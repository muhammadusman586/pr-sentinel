import { describe, expect, it } from "vitest";
import type { Finding } from "@pr-sentinel/shared";
import { parseUnifiedDiff } from "@pr-sentinel/review-core";
import { buildGithubReview } from "../src/lib/github-review.js";

const diff = `diff --git a/src/cart.ts b/src/cart.ts
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -10,4 +10,6 @@ export function total(items) {
   let sum = 0;
-  for (let i = 0; i < items.length; i++) {
+  for (let i = 0; i <= items.length; i++) {
+    if (!items[i]) continue;
     sum += items[i].price;
   }
+  return sum;
`;

const base: Omit<Finding, "id" | "startLine" | "endLine"> = {
  file: "src/cart.ts",
  severity: "high",
  category: "bug",
  title: "Off-by-one",
  explanation: "Reads past the end.",
  confidence: 0.9,
};
const info = { model: "claude-sonnet-5-5", reviewedFiles: 1, skippedFiles: 0, costUsd: 0.01, latencyMs: 4200 };

describe("buildGithubReview", () => {
  const files = parseUnifiedDiff(diff);

  it("posts single and multi-line inline comments with suggestion blocks", () => {
    const findings: Finding[] = [
      { ...base, id: "a", startLine: 11, endLine: 11, suggestion: "  for (let i = 0; i < items.length; i++) {" },
      { ...base, id: "b", startLine: 11, endLine: 12, severity: "medium", title: "Guard hides the bug" },
    ];
    const out = buildGithubReview(findings, files, info);
    expect(out.unplaced).toEqual([]);
    expect(out.comments.map((c) => c.comment)).toMatchObject([
      { path: "src/cart.ts", line: 11, side: "RIGHT" },
      { path: "src/cart.ts", line: 12, start_line: 11, start_side: "RIGHT" },
    ]);
    expect(out.comments[0]!.comment.body).toContain("```suggestion\n  for (let i = 0; i < items.length; i++) {\n```");
    expect(out.comments[0]!.comment).not.toHaveProperty("start_line");
    expect(out.body).toContain("Found **2** potential issues (1 high, 1 medium)");
  });

  it("anchors partially-covered ranges without a suggestion and lists out-of-diff findings in the body", () => {
    const findings: Finding[] = [
      { ...base, id: "c", startLine: 14, endLine: 30, suggestion: "x" },
      { ...base, id: "d", file: "src/other.ts", startLine: 1, endLine: 1, title: "Elsewhere" },
    ];
    const out = buildGithubReview(findings, files, info);
    expect(out.comments).toHaveLength(1);
    expect(out.comments[0]!.comment.line).toBe(15);
    expect(out.comments[0]!.comment.body).not.toContain("suggestion");
    expect(out.unplaced.map((f) => f.id)).toEqual(["d"]);
    expect(out.body).toContain("Findings outside the diff");
    expect(out.body).toContain("`src/other.ts:1`");
  });

  it("uses a longer fence when the suggestion contains backticks", () => {
    const out = buildGithubReview([{ ...base, id: "e", startLine: 15, endLine: 15, suggestion: "  return `${sum}```;" }], files, info);
    expect(out.comments[0]!.comment.body).toContain("````suggestion");
  });

  it("says so when there are no findings", () => {
    expect(buildGithubReview([], files, info).body).toContain("No issues found above the confidence threshold.");
  });
});
