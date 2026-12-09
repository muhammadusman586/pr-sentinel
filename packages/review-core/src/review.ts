import pLimit from "p-limit";
import type { Finding, ReviewResult, Severity } from "@pr-sentinel/shared";
import { buildFileContext, type FileContext } from "./context.js";
import { parseUnifiedDiff, skipReasonForFile, type SkippedFile } from "./diff.js";
import { filterFindings, findingId } from "./filter.js";
import { costUsd, createAnthropicClient, type LlmClient, type ModelPrice } from "./llm.js";
import {
  REPORT_FINDINGS_TOOL,
  REVIEW_SYSTEM_PROMPT,
  SELF_CHECK_SYSTEM_PROMPT,
  VERIFY_FINDINGS_TOOL,
  buildReviewPrompt,
  buildSelfCheckPrompt,
  parseReportedFindings,
  parseVerdicts,
} from "./prompt.js";

export const DEFAULT_MODEL = "claude-sonnet-5-5";
export const DEFAULT_SELF_CHECK_MODEL = "claude-haiku-5-5";

export interface ReviewLogger {
  debug?(obj: object, msg?: string): void;
  warn?(obj: object, msg?: string): void;
}

export interface ReviewOptions {
  /** Injected LLM client. Defaults to the Anthropic SDK client (needs ANTHROPIC_API_KEY). */
  client?: LlmClient;
  apiKey?: string;
  model?: string;
  /** Run a second, cheaper verification pass over every finding. */
  selfCheck?: boolean;
  selfCheckModel?: string;
  /** Max parallel LLM calls. */
  concurrency?: number;
  minConfidence?: number;
  minSeverity?: Severity;
  maxFindings?: number;
  /** Estimated input-token budget per file context. */
  maxTokensPerFile?: number;
  /** Estimated input-token budget for the whole PR; later files are skipped once exceeded. */
  maxTotalTokens?: number;
  maxOutputTokens?: number;
  /** Extra globs to skip (repo settings). */
  ignorePaths?: string[];
  prTitle?: string;
  prBody?: string;
  pricing?: Record<string, ModelPrice>;
  signal?: AbortSignal;
  logger?: ReviewLogger;
}

export interface ReviewDiffInput {
  /** Unified diff text. */
  diff: string;
  /** Optional full new-file contents keyed by path, used as extra context. */
  files?: Record<string, string>;
  options?: ReviewOptions;
}

export interface ReviewStats {
  llmCalls: number;
  /** Findings returned by the model before any filtering. */
  candidates: number;
  /** Items the model returned that failed schema validation. */
  invalid: number;
  /** Findings whose lines fall outside the changed hunks. */
  outOfRange: number;
  rejectedBySelfCheck: number;
  /** Findings removed by threshold/dedupe/cap. */
  filtered: number;
}

export interface ReviewDiffResult extends ReviewResult {
  reviewedFiles: string[];
  skippedFiles: SkippedFile[];
  errors: Array<{ file: string; message: string }>;
  stats: ReviewStats;
}

export class ReviewFailedError extends Error {
  constructor(
    message: string,
    readonly errors: Array<{ file: string; message: string }>,
  ) {
    super(message);
    this.name = "ReviewFailedError";
  }
}

const DEFAULTS = {
  concurrency: 4,
  minConfidence: 0.6,
  maxFindings: 20,
  maxTokensPerFile: 12_000,
  maxTotalTokens: 120_000,
  maxOutputTokens: 4096,
} as const;

/** Lines a finding may sit outside a changed hunk and still count as "in the diff". */
const RANGE_SLACK = 3;

function inChangedRanges(f: Pick<Finding, "startLine" | "endLine">, ranges: Array<[number, number]>): boolean {
  return ranges.some(([s, e]) => f.startLine <= e + RANGE_SLACK && f.endLine >= s - RANGE_SLACK);
}

/**
 * Review a unified diff: parse -> skip -> build per-file context -> LLM review (parallel) ->
 * optional self-check -> filter. Returns findings plus usage, cost and latency.
 */
export async function reviewDiff({ diff, files = {}, options = {} }: ReviewDiffInput): Promise<ReviewDiffResult> {
  const started = performance.now();
  const model = options.model ?? DEFAULT_MODEL;
  const selfCheckModel = options.selfCheckModel ?? DEFAULT_SELF_CHECK_MODEL;
  const maxTokensPerFile = options.maxTokensPerFile ?? DEFAULTS.maxTokensPerFile;
  const maxTotalTokens = options.maxTotalTokens ?? DEFAULTS.maxTotalTokens;
  const maxOutputTokens = options.maxOutputTokens ?? DEFAULTS.maxOutputTokens;
  const log = options.logger;

  const usage = { inputTokens: 0, outputTokens: 0, costUsd: 0 };
  const stats: ReviewStats = { llmCalls: 0, candidates: 0, invalid: 0, outOfRange: 0, rejectedBySelfCheck: 0, filtered: 0 };
  const skippedFiles: SkippedFile[] = [];
  const errors: Array<{ file: string; message: string }> = [];

  // 1-2. Parse, skip, build context within the PR budget.
  const contexts: FileContext[] = [];
  let budgetUsed = 0;
  for (const file of parseUnifiedDiff(diff)) {
    const reason = skipReasonForFile(file, options.ignorePaths);
    if (reason) {
      skippedFiles.push({ path: file.path, reason });
      continue;
    }
    const ctx = buildFileContext(file, files[file.path], { maxTokens: maxTokensPerFile });
    if (budgetUsed + ctx.tokens > maxTotalTokens) {
      skippedFiles.push({ path: file.path, reason: "token-budget" });
      continue;
    }
    budgetUsed += ctx.tokens;
    contexts.push(ctx);
  }

  if (contexts.length === 0) {
    return {
      findings: [],
      usage: { inputTokens: 0, outputTokens: 0, costUsd: 0, latencyMs: Math.round(performance.now() - started) },
      model,
      reviewedFiles: [],
      skippedFiles,
      errors,
      stats,
    };
  }

  const client = options.client ?? createAnthropicClient({ apiKey: options.apiKey });
  const limit = pLimit(options.concurrency ?? DEFAULTS.concurrency);

  const track = (callModel: string, u: { inputTokens: number; outputTokens: number }) => {
    stats.llmCalls++;
    usage.inputTokens += u.inputTokens;
    usage.outputTokens += u.outputTokens;
    usage.costUsd += costUsd(callModel, u, options.pricing);
  };

  // 3-4. Review each file, then optionally verify its findings.
  const reviewFile = async (ctx: FileContext): Promise<Finding[]> => {
    const res = await client.complete({
      model,
      system: REVIEW_SYSTEM_PROMPT,
      prompt: buildReviewPrompt(ctx, { prTitle: options.prTitle, prBody: options.prBody }),
      tool: REPORT_FINDINGS_TOOL,
      maxTokens: maxOutputTokens,
      signal: options.signal,
    });
    track(model, res.usage);

    const { findings: raw, rejected } = parseReportedFindings(res.toolInput);
    stats.invalid += rejected;
    stats.candidates += raw.length;

    let findings: Finding[] = [];
    for (const r of raw) {
      const startLine = Math.min(r.startLine, r.endLine);
      const endLine = Math.max(r.startLine, r.endLine);
      if (!inChangedRanges({ startLine, endLine }, ctx.changedRanges)) {
        stats.outOfRange++;
        continue;
      }
      const base = { ...r, file: ctx.path, startLine, endLine };
      findings.push({ ...base, id: findingId(base) });
    }

    if (options.selfCheck && findings.length > 0) {
      findings = await verifyFindings(ctx, findings);
    }
    return findings;
  };

  const verifyFindings = async (ctx: FileContext, findings: Finding[]): Promise<Finding[]> => {
    const res = await client.complete({
      model: selfCheckModel,
      system: SELF_CHECK_SYSTEM_PROMPT,
      prompt: buildSelfCheckPrompt(ctx, findings),
      tool: VERIFY_FINDINGS_TOOL,
      maxTokens: Math.min(maxOutputTokens, 2048),
      signal: options.signal,
    });
    track(selfCheckModel, res.usage);

    const verdicts = new Map(parseVerdicts(res.toolInput).map((v) => [v.index, v]));
    const kept: Finding[] = [];
    findings.forEach((f, i) => {
      const v = verdicts.get(i);
      if (!v) {
        kept.push(f); // unverified: keep as-is, the threshold still applies
        return;
      }
      if (!v.isReal) {
        stats.rejectedBySelfCheck++;
        log?.debug?.({ file: f.file, title: f.title, reason: v.reason }, "self-check rejected finding");
        return;
      }
      // Blend both opinions; geometric mean penalises disagreement without zeroing it.
      kept.push({ ...f, confidence: Math.round(Math.sqrt(f.confidence * v.confidence) * 1000) / 1000 });
    });
    return kept;
  };

  const perFile = await Promise.all(
    contexts.map((ctx) =>
      limit(async () => {
        try {
          return await reviewFile(ctx);
        } catch (err) {
          if (options.signal?.aborted) throw err;
          const message = err instanceof Error ? err.message : String(err);
          errors.push({ file: ctx.path, message });
          log?.warn?.({ file: ctx.path, err: message }, "file review failed");
          return [];
        }
      }),
    ),
  );

  if (errors.length === contexts.length) {
    throw new ReviewFailedError(`Review failed for all ${contexts.length} file(s): ${errors[0]?.message}`, errors);
  }

  // 5. Filter.
  const all = perFile.flat();
  const findings = filterFindings(all, {
    minConfidence: options.minConfidence ?? DEFAULTS.minConfidence,
    maxFindings: options.maxFindings ?? DEFAULTS.maxFindings,
    minSeverity: options.minSeverity,
  });
  stats.filtered = all.length - findings.length;

  return {
    findings,
    usage: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costUsd: Math.round(usage.costUsd * 1e6) / 1e6,
      latencyMs: Math.round(performance.now() - started),
    },
    model,
    reviewedFiles: contexts.map((c) => c.path),
    skippedFiles,
    errors,
    stats,
  };
}
