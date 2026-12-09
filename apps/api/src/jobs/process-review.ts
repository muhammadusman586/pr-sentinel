import pLimit from "p-limit";
import { UnrecoverableError } from "bullmq";
import type { Finding as DbFinding, PrismaClient, Review } from "@prisma/client";
import type { Logger } from "pino";
import type { Finding } from "@pr-sentinel/shared";
import {
  parseUnifiedDiff,
  reviewDiff,
  skipReasonForFile,
  type LlmClient,
  type ReviewDiffResult,
} from "@pr-sentinel/review-core";
import { buildGithubReview } from "../lib/github-review.js";
import { httpStatusOf, type InstallationOctokit } from "../lib/github.js";
import { categoryFromDb, categoryToDb, parseRepoSettings } from "../lib/mappers.js";
import type { ReviewJobData } from "../queue.js";

export interface ProcessReviewDeps {
  prisma: PrismaClient;
  getOctokit: (installationId: number) => Promise<InstallationOctokit>;
  logger: Logger;
  model: string;
  selfCheck: boolean;
  selfCheckModel: string;
  /** Injected for tests; defaults to the Anthropic client inside review-core. */
  llmClient?: LlmClient;
  anthropicApiKey?: string;
  /** Limits for fetching full-file context from GitHub. */
  maxContextFiles?: number;
  maxFileBytes?: number;
}

export interface JobAttempt {
  attempt: number;
  maxAttempts: number;
}

export type ProcessReviewResult =
  | { status: "skipped"; reason: string; reviewId?: string }
  | { status: "done"; reviewId: string; findings: number; inlineComments: number };

/**
 * Worker job: fetch PR diff + file contents, run review-core, persist Review/Findings and
 * post a GitHub review with inline comments. Safe to retry: a review already posted for the
 * same head SHA is skipped, and a review saved but not yet posted is re-posted without
 * paying for another LLM run.
 */
export async function processReviewJob(data: ReviewJobData, deps: ProcessReviewDeps, attempt: JobAttempt): Promise<ProcessReviewResult> {
  const { prisma, logger } = deps;
  const log = logger.child({ repo: data.repoFullName, pr: data.prNumber, trigger: data.trigger });
  const octokit = await deps.getOctokit(data.installationId);
  const base = { owner: data.owner, repo: data.repo, pull_number: data.prNumber };

  // 1. Current PR state.
  const { data: pr } = await octokit.request("GET /repos/{owner}/{repo}/pulls/{pull_number}", base);
  if (pr.state !== "open") return { status: "skipped", reason: "pr-not-open" };
  const headSha = data.headSha ?? pr.head.sha;
  if (data.headSha && pr.head.sha !== data.headSha) {
    // A newer push exists; its own synchronize job will review it.
    return { status: "skipped", reason: "stale-head" };
  }

  // 2. Installation, repository and review rows.
  const installation = await prisma.installation.upsert({
    where: { githubInstallationId: data.installationId },
    update: {},
    create: { githubInstallationId: data.installationId, accountLogin: data.owner },
  });
  const repo = await prisma.repository.upsert({
    where: { fullName: data.repoFullName },
    update: {},
    create: { fullName: data.repoFullName, installationId: installation.id },
  });
  if (!repo.enabled) return { status: "skipped", reason: "repo-disabled" };
  const settings = parseRepoSettings(repo.settings);

  let review = await prisma.review.upsert({
    where: { repoId_prNumber_headSha: { repoId: repo.id, prNumber: data.prNumber, headSha } },
    update: { prTitle: pr.title },
    create: { repoId: repo.id, prNumber: data.prNumber, headSha, prTitle: pr.title, model: deps.model, status: "queued" },
  });
  const forceRerun = data.trigger === "comment";
  if (review.status === "done" && review.githubReviewId !== null && !forceRerun) {
    return { status: "skipped", reason: "already-reviewed", reviewId: review.id };
  }

  try {
    // 3. Diff.
    let diff: string;
    try {
      const res = await octokit.request("GET /repos/{owner}/{repo}/pulls/{pull_number}", { ...base, mediaType: { format: "diff" } });
      diff = res.data as unknown as string;
    } catch (err) {
      if (httpStatusOf(err) === 406) throw new UnrecoverableError("Diff is too large for the GitHub API to return");
      throw err;
    }
    const diffFiles = parseUnifiedDiff(diff);

    // 4. Review (or reuse findings saved by a previous attempt that failed while posting).
    let findings: Finding[];
    let summary: { model: string; reviewedFiles: number; skippedFiles: number; costUsd: number; latencyMs: number };
    if (review.status === "done" && !forceRerun) {
      const stored = await prisma.finding.findMany({ where: { reviewId: review.id } });
      findings = stored.map(dbToFinding);
      const reviewable = diffFiles.filter((f) => !skipReasonForFile(f, settings.ignorePaths)).length;
      summary = { model: review.model, reviewedFiles: reviewable, skippedFiles: diffFiles.length - reviewable, costUsd: review.costUsd, latencyMs: review.latencyMs };
      log.info({ reviewId: review.id }, "re-posting previously saved review");
    } else {
      review = await prisma.review.update({ where: { id: review.id }, data: { status: "running", error: null, model: deps.model } });
      const files = await fetchFileContents(octokit, data, headSha, diffFiles, settings.ignorePaths, deps);
      const result = await reviewDiff({
        diff,
        files,
        options: {
          client: deps.llmClient,
          apiKey: deps.anthropicApiKey,
          model: deps.model,
          selfCheck: deps.selfCheck,
          selfCheckModel: deps.selfCheckModel,
          minConfidence: settings.confidenceThreshold,
          ignorePaths: settings.ignorePaths,
          prTitle: pr.title,
          prBody: pr.body ?? undefined,
          logger: log,
        },
      });
      review = await saveResult(prisma, review, result);
      findings = await prisma.finding.findMany({ where: { reviewId: review.id } }).then((rows) => rows.map(dbToFinding));
      summary = {
        model: result.model,
        reviewedFiles: result.reviewedFiles.length,
        skippedFiles: result.skippedFiles.length,
        costUsd: result.usage.costUsd,
        latencyMs: result.usage.latencyMs,
      };
      log.info({ reviewId: review.id, findings: findings.length, ...result.stats, costUsd: result.usage.costUsd }, "review complete");
    }

    // 5. Post to GitHub.
    const payload = buildGithubReview(findings, diffFiles, summary);
    const posted = await postReview(octokit, data, headSha, payload, log);
    await prisma.review.update({ where: { id: review.id }, data: { githubReviewId: BigInt(posted.reviewId) } });

    // 6. Remember comment ids so feedback can later be synced with GitHub reactions.
    for (const { findingId, commentId } of posted.commentIds) {
      await prisma.finding.update({ where: { id: findingId }, data: { githubCommentId: BigInt(commentId) } });
    }

    return { status: "done", reviewId: review.id, findings: findings.length, inlineComments: posted.commentIds.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const final = attempt.attempt >= attempt.maxAttempts || err instanceof UnrecoverableError;
    await prisma.review
      .update({ where: { id: review.id }, data: { status: final ? "failed" : review.status === "done" ? "done" : "queued", error: message.slice(0, 2000) } })
      .catch(() => undefined);
    log.warn({ err: message, attempt: attempt.attempt, final }, "review job failed");
    throw err;
  }
}

function dbToFinding(f: DbFinding): Finding {
  return {
    id: f.id,
    file: f.file,
    startLine: f.startLine,
    endLine: f.endLine,
    severity: f.severity,
    category: categoryFromDb(f.category),
    title: f.title,
    explanation: f.explanation,
    ...(f.suggestion ? { suggestion: f.suggestion } : {}),
    confidence: f.confidence,
  };
}

async function saveResult(prisma: PrismaClient, review: Review, result: ReviewDiffResult): Promise<Review> {
  const [, , updated] = await prisma.$transaction([
    prisma.finding.deleteMany({ where: { reviewId: review.id } }),
    prisma.finding.createMany({
      data: result.findings.map((f) => ({
        reviewId: review.id,
        file: f.file,
        startLine: f.startLine,
        endLine: f.endLine,
        severity: f.severity,
        category: categoryToDb(f.category),
        title: f.title,
        explanation: f.explanation,
        suggestion: f.suggestion ?? null,
        confidence: f.confidence,
      })),
    }),
    prisma.review.update({
      where: { id: review.id },
      data: {
        status: "done",
        model: result.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        costUsd: result.usage.costUsd,
        latencyMs: result.usage.latencyMs,
        error: result.errors.length ? `Partial review: ${result.errors.map((e) => `${e.file}: ${e.message}`).join("; ")}`.slice(0, 2000) : null,
        githubReviewId: null,
      },
    }),
  ]);
  return updated;
}

async function fetchFileContents(
  octokit: InstallationOctokit,
  data: ReviewJobData,
  ref: string,
  diffFiles: ReturnType<typeof parseUnifiedDiff>,
  ignorePaths: string[],
  deps: ProcessReviewDeps,
): Promise<Record<string, string>> {
  const maxFiles = deps.maxContextFiles ?? 40;
  const maxBytes = deps.maxFileBytes ?? 200_000;
  const targets = diffFiles.filter((f) => !skipReasonForFile(f, ignorePaths)).slice(0, maxFiles);
  const limit = pLimit(5);
  const files: Record<string, string> = {};

  await Promise.all(
    targets.map((file) =>
      limit(async () => {
        try {
          const res = await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", {
            owner: data.owner,
            repo: data.repo,
            path: file.path,
            ref,
            mediaType: { format: "raw" },
          });
          const text = res.data as unknown as string;
          if (typeof text === "string" && text.length <= maxBytes) files[file.path] = text;
        } catch (err) {
          // Missing context is not fatal: the file is reviewed from its hunks alone.
          deps.logger.debug({ path: file.path, status: httpStatusOf(err) }, "could not fetch file content");
        }
      }),
    ),
  );
  return files;
}

async function postReview(
  octokit: InstallationOctokit,
  data: ReviewJobData,
  headSha: string,
  payload: ReturnType<typeof buildGithubReview>,
  log: Logger,
): Promise<{ reviewId: number; commentIds: Array<{ findingId: string; commentId: number }> }> {
  const route = "POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews" as const;
  const base = { owner: data.owner, repo: data.repo, pull_number: data.prNumber, commit_id: headSha, event: "COMMENT" as const };

  let created;
  try {
    created = await octokit.request(route, { ...base, body: payload.body, comments: payload.comments.map((c) => c.comment) });
  } catch (err) {
    if (httpStatusOf(err) !== 422 || payload.comments.length === 0) throw err;
    // GitHub rejected a comment position (e.g. the diff moved). Fall back to a body-only review.
    log.warn("inline comments rejected by GitHub; posting summary-only review");
    const extra = payload.comments
      .map(({ finding: f }) => `- **${f.severity}** \`${f.file}:${f.startLine}\`: ${f.title}. ${f.explanation}`)
      .join("\n");
    created = await octokit.request(route, { ...base, body: `${payload.body}\n\n${extra}` });
    return { reviewId: Number(created.data.id), commentIds: [] };
  }

  const reviewId = Number(created.data.id);
  if (payload.comments.length === 0) return { reviewId, commentIds: [] };

  // We post at most `maxFindings` (default 20) comments, so a single page of 100 is enough.
  const { data: comments } = await octokit.request("GET /repos/{owner}/{repo}/pulls/{pull_number}/reviews/{review_id}/comments", {
    owner: data.owner,
    repo: data.repo,
    pull_number: data.prNumber,
    review_id: reviewId,
    per_page: 100,
  });
  const commentIds: Array<{ findingId: string; commentId: number }> = [];
  const used = new Set<number>();
  for (const { finding, comment } of payload.comments) {
    const match = comments.find(
      (c) => !used.has(Number(c.id)) && c.path === comment.path && (c.line ?? c.original_line) === comment.line && c.body === comment.body,
    );
    if (match) {
      used.add(Number(match.id));
      commentIds.push({ findingId: finding.id, commentId: Number(match.id) });
    }
  }
  return { reviewId, commentIds };
}
