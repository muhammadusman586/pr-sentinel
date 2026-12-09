import type { Finding } from "@pr-sentinel/shared";
import type { ReviewDiffResult } from "./review.js";

const SEVERITY_LABEL: Record<Finding["severity"], string> = {
  critical: "CRITICAL",
  high: "HIGH",
  medium: "MEDIUM",
  low: "LOW",
};

/** Plain-text rendering of a finding (CLI output, logs). */
export function formatFinding(f: Finding, index?: number): string {
  const range = f.startLine === f.endLine ? `${f.startLine}` : `${f.startLine}-${f.endLine}`;
  const head = `${index !== undefined ? `${index + 1}. ` : ""}[${SEVERITY_LABEL[f.severity]}] ${f.file}:${range}  ${f.title}`;
  const lines = [head, `   ${f.category} | confidence ${f.confidence.toFixed(2)}`, `   ${f.explanation}`];
  if (f.suggestion) {
    lines.push("   Suggested change:");
    for (const l of f.suggestion.split("\n")) lines.push(`   | ${l}`);
  }
  return lines.join("\n");
}

export function formatReview(result: ReviewDiffResult): string {
  const out: string[] = [];
  if (result.findings.length === 0) out.push("No findings above the confidence threshold.");
  else out.push(`${result.findings.length} finding(s):`, "", ...result.findings.map((f, i) => `${formatFinding(f, i)}\n`));

  out.push(
    "---",
    `Model: ${result.model}`,
    `Reviewed: ${result.reviewedFiles.length} file(s)` +
      (result.skippedFiles.length ? `, skipped ${result.skippedFiles.length} (${result.skippedFiles.map((s) => `${s.path}: ${s.reason}`).join(", ")})` : ""),
    `Tokens: ${result.usage.inputTokens} in / ${result.usage.outputTokens} out | Cost: $${result.usage.costUsd.toFixed(4)} | Latency: ${(result.usage.latencyMs / 1000).toFixed(1)}s`,
    `Pipeline: ${result.stats.candidates} candidate(s), ${result.stats.rejectedBySelfCheck} rejected by self-check, ` +
      `${result.stats.outOfRange} out of range, ${result.stats.filtered} filtered`,
  );
  if (result.errors.length) out.push(`Errors: ${result.errors.map((e) => `${e.file}: ${e.message}`).join("; ")}`);
  return out.join("\n");
}
