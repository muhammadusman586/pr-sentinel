import { pino } from "pino";
import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { LlmClient } from "@pr-sentinel/review-core";
import { processReviewJob } from "../src/jobs/process-review.js";
import type { InstallationOctokit } from "../src/lib/github.js";
import type { ReviewJobData } from "../src/queue.js";

const DIFF = `diff --git a/src/cart.ts b/src/cart.ts
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -1,3 +1,3 @@
 export function total(items) {
-  for (let i = 0; i < items.length; i++) {}
+  for (let i = 0; i <= items.length; i++) {}
 }
`;

const job: ReviewJobData = {
  installationId: 1,
  owner: "acme-labs",
  repo: "demo",
  repoFullName: "acme-labs/demo",
  prNumber: 5,
  headSha: "sha1",
  prTitle: "Loop fix",
  trigger: "opened",
};

function setup(reviewOverrides: Record<string, unknown> = {}) {
  const review = { id: "rev1", status: "queued", githubReviewId: null, model: "m", costUsd: 0, latencyMs: 0, ...reviewOverrides };
  const savedFindings: Array<Record<string, unknown>> = [];
  const prisma = {
    installation: { upsert: vi.fn().mockResolvedValue({ id: "inst1" }) },
    repository: { upsert: vi.fn().mockResolvedValue({ id: "repo1", enabled: true, settings: { confidenceThreshold: 0.5, ignorePaths: [] } }) },
    review: {
      upsert: vi.fn().mockResolvedValue(review),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => Object.assign(review, data)),
    },
    finding: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      createMany: vi.fn(async ({ data }: { data: Array<Record<string, unknown>> }) => {
        data.forEach((d, i) => savedFindings.push({ ...d, id: `f${i}`, githubCommentId: null, feedback: "none" }));
        return { count: data.length };
      }),
      findMany: vi.fn(async () => savedFindings),
      update: vi.fn().mockResolvedValue({}),
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  const requests: Array<{ route: string; params: Record<string, unknown> }> = [];
  const octokit = {
    request: vi.fn(async (route: string, params: Record<string, unknown>) => {
      requests.push({ route, params });
      if (route === "GET /repos/{owner}/{repo}/pulls/{pull_number}") {
        const format = (params.mediaType as { format?: string } | undefined)?.format;
        return format === "diff" ? { data: DIFF } : { data: { state: "open", title: "Loop fix", body: null, head: { sha: "sha1" } } };
      }
      if (route === "GET /repos/{owner}/{repo}/contents/{path}") return { data: "export function total(items) {\n  for (let i = 0; i <= items.length; i++) {}\n}\n" };
      if (route === "POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews") return { data: { id: 777 } };
      if (route.endsWith("/reviews/{review_id}/comments")) {
        const posted = requests.find((r) => r.route.startsWith("POST"))!.params.comments as Array<{ path: string; line: number; body: string }>;
        return { data: posted.map((c, i) => ({ id: 9000 + i, path: c.path, line: c.line, body: c.body })) };
      }
      throw new Error(`unexpected route ${route}`);
    }),
  };

  const llm: LlmClient = {
    complete: vi.fn(async () => ({
      toolInput: {
        findings: [
          { startLine: 2, endLine: 2, severity: "high", category: "bug", title: "Off-by-one", explanation: "Reads past the end.", suggestion: "  for (let i = 0; i < items.length; i++) {}", confidence: 0.9 },
        ],
      },
      usage: { inputTokens: 500, outputTokens: 100 },
      stopReason: "tool_use",
    })),
  };

  const deps = {
    prisma: prisma as unknown as PrismaClient,
    getOctokit: async () => octokit as unknown as InstallationOctokit,
    logger: pino({ level: "silent" }),
    model: "claude-sonnet-5-5",
    selfCheck: false,
    selfCheckModel: "claude-haiku-5-5",
    llmClient: llm,
  };
  return { prisma, octokit, requests, llm, deps, review };
}

describe("processReviewJob", () => {
  it("reviews the PR, saves findings and posts an inline review with a suggestion", async () => {
    const { deps, requests, prisma, review } = setup();
    const result = await processReviewJob(job, deps, { attempt: 1, maxAttempts: 4 });

    expect(result).toEqual({ status: "done", reviewId: "rev1", findings: 1, inlineComments: 1 });
    expect(review).toMatchObject({ status: "done", inputTokens: 500, outputTokens: 100, githubReviewId: 777n });
    expect(prisma.finding.createMany.mock.calls[0]![0].data[0]).toMatchObject({ file: "src/cart.ts", startLine: 2, category: "bug" });

    const post = requests.find((r) => r.route.startsWith("POST"))!;
    expect(post.params).toMatchObject({ commit_id: "sha1", event: "COMMENT" });
    const comments = post.params.comments as Array<{ path: string; line: number; body: string }>;
    expect(comments).toHaveLength(1);
    expect(comments[0]).toMatchObject({ path: "src/cart.ts", line: 2, side: "RIGHT" });
    expect(comments[0]!.body).toContain("```suggestion");
    expect(prisma.finding.update).toHaveBeenCalledWith({ where: { id: "f0" }, data: { githubCommentId: 9000n } });
  });

  it("skips a review that was already posted for the same head SHA", async () => {
    const { deps, llm } = setup({ status: "done", githubReviewId: 1n });
    const result = await processReviewJob(job, deps, { attempt: 1, maxAttempts: 4 });
    expect(result).toMatchObject({ status: "skipped", reason: "already-reviewed" });
    expect(llm.complete).not.toHaveBeenCalled();
  });

  it("skips stale jobs when the PR head moved", async () => {
    const { deps } = setup();
    const result = await processReviewJob({ ...job, headSha: "old" }, deps, { attempt: 1, maxAttempts: 4 });
    expect(result).toEqual({ status: "skipped", reason: "stale-head" });
  });

  it("marks the review failed on the final attempt and rethrows", async () => {
    const { deps, review } = setup();
    (deps.llmClient.complete as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("overloaded"));
    await expect(processReviewJob(job, deps, { attempt: 4, maxAttempts: 4 })).rejects.toThrow(/overloaded/);
    expect(review.status).toBe("failed");
  });
});
