import type { Finding, Severity } from "@pr-sentinel/shared";
import type { DiffFile } from "@pr-sentinel/review-core";

export interface ReviewComment {
  path: string;
  line: number;
  side: "RIGHT";
  start_line?: number;
  start_side?: "RIGHT";
  body: string;
}

export interface PlacedComment {
  finding: Finding;
  comment: ReviewComment;
}

export interface GithubReviewPayload {
  body: string;
  comments: PlacedComment[];
  /** Findings whose lines are not part of the diff; listed in the review body instead. */
  unplaced: Finding[];
}

export interface ReviewSummaryInfo {
  model: string;
  reviewedFiles: number;
  skippedFiles: number;
  costUsd: number;
  latencyMs: number;
  dashboardUrl?: string;
}

const SEVERITY_LABEL: Record<Severity, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

/** Map each commentable new-file line to the index of the hunk it belongs to. */
function lineToHunk(file: DiffFile): Map<number, number> {
  const map = new Map<number, number>();
  file.hunks.forEach((hunk, i) => {
    for (const line of hunk.lines) if (line.newLine !== undefined) map.set(line.newLine, i);
  });
  return map;
}

export function commentBody(f: Finding, withSuggestion: boolean): string {
  const parts = [`**${SEVERITY_LABEL[f.severity]} · ${f.category}**: ${f.title}`, "", f.explanation];
  if (withSuggestion && f.suggestion !== undefined) {
    // Use a fence longer than any backtick run inside the suggestion.
    const longest = Math.max(2, ...(f.suggestion.match(/`+/g) ?? []).map((m) => m.length));
    const fence = "`".repeat(longest + 1);
    parts.push("", `${fence}suggestion`, f.suggestion.replace(/\n$/, ""), fence);
  }
  parts.push("", `<sub>PR Sentinel · confidence ${f.confidence.toFixed(2)}</sub>`);
  return parts.join("\n");
}

/**
 * Turn findings into a GitHub review: inline comments where the lines are in the diff
 * (multi-line ranges and suggestion blocks when the whole range is inside one hunk),
 * everything else summarised in the review body.
 */
export function buildGithubReview(findings: Finding[], diffFiles: DiffFile[], info: ReviewSummaryInfo): GithubReviewPayload {
  const files = new Map(diffFiles.map((f) => [f.path, lineToHunk(f)]));
  const comments: PlacedComment[] = [];
  const unplaced: Finding[] = [];

  for (const f of findings) {
    const hunks = files.get(f.file);
    if (!hunks) {
      unplaced.push(f);
      continue;
    }
    const range = Array.from({ length: f.endLine - f.startLine + 1 }, (_, i) => f.startLine + i);
    const startHunk = hunks.get(f.startLine);
    const wholeRange = startHunk !== undefined && range.every((l) => hunks.get(l) === startHunk);

    if (wholeRange) {
      comments.push({
        finding: f,
        comment: {
          path: f.file,
          line: f.endLine,
          side: "RIGHT",
          ...(f.startLine < f.endLine ? { start_line: f.startLine, start_side: "RIGHT" as const } : {}),
          body: commentBody(f, true),
        },
      });
      continue;
    }
    // Partially in the diff: anchor on the last commentable line, without a suggestion (it would replace the wrong lines).
    const anchor = [...range].reverse().find((l) => hunks.has(l));
    if (anchor !== undefined) {
      comments.push({ finding: f, comment: { path: f.file, line: anchor, side: "RIGHT", body: commentBody(f, false) } });
    } else {
      unplaced.push(f);
    }
  }

  return { body: summaryBody(findings, unplaced, info), comments, unplaced };
}

export function summaryBody(findings: Finding[], unplaced: Finding[], info: ReviewSummaryInfo): string {
  const lines = ["### PR Sentinel review", ""];
  if (findings.length === 0) {
    lines.push("No issues found above the confidence threshold.");
  } else {
    const counts = SEVERITIES.map((s) => [s, findings.filter((f) => f.severity === s).length] as const)
      .filter(([, n]) => n > 0)
      .map(([s, n]) => `${n} ${s}`);
    lines.push(`Found **${findings.length}** potential issue${findings.length === 1 ? "" : "s"} (${counts.join(", ")}).`);
  }
  if (unplaced.length > 0) {
    lines.push("", "<details><summary>Findings outside the diff</summary>", "");
    for (const f of unplaced) {
      lines.push(`- **${SEVERITY_LABEL[f.severity]}** \`${f.file}:${f.startLine}\`: ${f.title}. ${f.explanation}`);
    }
    lines.push("", "</details>");
  }
  const meta = [
    `${info.reviewedFiles} file${info.reviewedFiles === 1 ? "" : "s"} reviewed`,
    info.skippedFiles ? `${info.skippedFiles} skipped` : "",
    info.model,
    `$${info.costUsd.toFixed(4)}`,
    `${(info.latencyMs / 1000).toFixed(1)}s`,
  ].filter(Boolean);
  lines.push("", `<sub>${meta.join(" · ")}${info.dashboardUrl ? ` · [details](${info.dashboardUrl})` : ""}</sub>`);
  return lines.join("\n");
}
