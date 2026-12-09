#!/usr/bin/env node
/**
 * Review a local patch file:
 *   pnpm --filter @pr-sentinel/review-core review --diff path/to/change.patch [--repo .] [--self-check] [--json]
 *   git diff main | pnpm --filter @pr-sentinel/review-core review --diff -
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { parseUnifiedDiff, skipReasonForFile } from "./diff.js";
import { formatReview } from "./format.js";
import { DEFAULT_MODEL, DEFAULT_SELF_CHECK_MODEL, reviewDiff } from "./review.js";

const HELP = `Usage: review --diff <file.patch | -> [options]

Options:
  --diff <path>            Unified diff to review ("-" reads stdin)            (required)
  --repo <dir>             Checkout of the new code; full files are sent as context
  --model <id>             Review model (default ${DEFAULT_MODEL})
  --self-check             Verify findings with a second pass (${DEFAULT_SELF_CHECK_MODEL})
  --min-confidence <0..1>  Confidence threshold (default 0.6)
  --max-findings <n>       Cap on findings (default 20)
  --concurrency <n>        Parallel LLM calls (default 4)
  --json                   Print the raw ReviewResult as JSON
  -h, --help               Show this help

Requires ANTHROPIC_API_KEY in the environment.`;

// pnpm runs package scripts from the package dir; resolve user paths against where they ran the command.
const userCwd = process.env.INIT_CWD ?? process.cwd();

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      diff: { type: "string" },
      repo: { type: "string" },
      model: { type: "string" },
      "self-check": { type: "boolean", default: false },
      "min-confidence": { type: "string" },
      "max-findings": { type: "string" },
      concurrency: { type: "string" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
    allowPositionals: false,
  });

  if (values.help) {
    console.log(HELP);
    return;
  }
  if (!values.diff) fail(`--diff is required\n\n${HELP}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    fail("ANTHROPIC_API_KEY is not set. Export it first, e.g. `export ANTHROPIC_API_KEY=sk-ant-...`.");
  }

  const diff = values.diff === "-" ? await readStdin() : await readFile(resolve(userCwd, values.diff), "utf8").catch(() => fail(`cannot read diff file: ${values.diff}`));
  if (!diff.trim()) fail("the diff is empty");

  // Optional full-file context from a local checkout.
  const files: Record<string, string> = {};
  if (values.repo) {
    const root = resolve(userCwd, values.repo);
    for (const file of parseUnifiedDiff(diff)) {
      if (skipReasonForFile(file)) continue;
      try {
        files[file.path] = await readFile(resolve(root, file.path), "utf8");
      } catch {
        /* file not present locally: review with hunks only */
      }
    }
  }

  const num = (v: string | undefined) => (v === undefined ? undefined : Number(v));
  if (!values.json) console.error("Reviewing…");
  const result = await reviewDiff({
    diff,
    files,
    options: {
      model: values.model,
      selfCheck: values["self-check"],
      minConfidence: num(values["min-confidence"]),
      maxFindings: num(values["max-findings"]),
      concurrency: num(values.concurrency),
    },
  });

  console.log(values.json ? JSON.stringify(result, null, 2) : formatReview(result));
}

main().catch((err: unknown) => {
  console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
