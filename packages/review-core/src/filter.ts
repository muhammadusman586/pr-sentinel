import { createHash } from "node:crypto";
import type { Finding, Severity } from "@pr-sentinel/shared";

export const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export interface FilterOptions {
  /** Drop findings below this confidence (0..1). */
  minConfidence: number;
  /** Keep at most this many findings per PR (highest severity, then confidence). */
  maxFindings: number;
  /** Drop findings below this severity. Default: keep all. */
  minSeverity?: Severity;
}

/** Stable id so re-reviews of the same code produce the same ids (useful for dedupe across runs). */
export function findingId(f: Pick<Finding, "file" | "startLine" | "endLine" | "title">): string {
  return createHash("sha1")
    .update(`${f.file}:${f.startLine}:${f.endLine}:${normalizeTitle(f.title)}`)
    .digest("hex")
    .slice(0, 16);
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(title: string): Set<string> {
  return new Set(normalizeTitle(title).split(" ").filter((w) => w.length > 2));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

function overlaps(a: Finding, b: Finding, slack = 2): boolean {
  return a.file === b.file && a.startLine <= b.endLine + slack && b.startLine <= a.endLine + slack;
}

/** Two findings are duplicates if they cover overlapping lines and talk about the same thing. */
export function isDuplicate(a: Finding, b: Finding): boolean {
  if (!overlaps(a, b)) return false;
  if (a.category === b.category && a.startLine === b.startLine && a.endLine === b.endLine) return true;
  return jaccard(tokens(a.title), tokens(b.title)) >= 0.5;
}

export function compareFindings(a: Finding, b: Finding): number {
  return (
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    b.confidence - a.confidence ||
    a.file.localeCompare(b.file) ||
    a.startLine - b.startLine
  );
}

/** Confidence threshold -> dedupe (keep the stronger finding) -> sort -> cap. */
export function filterFindings(findings: readonly Finding[], opts: FilterOptions): Finding[] {
  const minRank = opts.minSeverity ? SEVERITY_RANK[opts.minSeverity] : Number.POSITIVE_INFINITY;
  const candidates = findings
    .filter((f) => f.confidence >= opts.minConfidence && SEVERITY_RANK[f.severity] <= minRank)
    .sort(compareFindings);

  const kept: Finding[] = [];
  for (const f of candidates) {
    if (!kept.some((k) => isDuplicate(k, f))) kept.push(f);
  }
  return kept.slice(0, Math.max(0, opts.maxFindings));
}
