import type { DiffFile, DiffHunk } from "./diff.js";

/** Rough token estimate (~4 characters per token for code). Good enough for budgeting. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export type FileContextMode = "full" | "windows" | "none";

export interface FileContext {
  path: string;
  status: DiffFile["status"];
  oldPath?: string;
  /** Changed hunks rendered with explicit new-file line numbers. */
  diffText: string;
  /** Surrounding source from the new file (full file or windows around hunks). */
  sourceText?: string;
  sourceMode: FileContextMode;
  tokens: number;
  /** True when hunks or source had to be cut to fit the budget. */
  truncated: boolean;
  /** Inclusive new-file line ranges covered by the hunks. */
  changedRanges: Array<[number, number]>;
}

export interface BuildContextOptions {
  /** Max estimated tokens for this file's context (diff + source). */
  maxTokens: number;
  /** Lines of surrounding source to include around each hunk when the full file does not fit. */
  windowLines?: number;
}

const MIN_SOURCE_TOKENS = 200;

function pad(n: number | undefined, width: number): string {
  return (n === undefined ? "" : String(n)).padStart(width, " ");
}

export function renderHunk(hunk: DiffHunk): string {
  const width = String(hunk.newStart + hunk.newLines).length + 1;
  const out = [hunk.header];
  for (const line of hunk.lines) {
    if (line.type === "add") out.push(`${pad(line.newLine, width)} + ${line.content}`);
    else if (line.type === "del") out.push(`${pad(undefined, width)} - ${line.content}`);
    else out.push(`${pad(line.newLine, width)}   ${line.content}`);
  }
  return out.join("\n");
}

function renderSourceLines(lines: string[], from: number, to: number): string {
  const width = String(to).length;
  const out: string[] = [];
  for (let n = from; n <= to; n++) out.push(`${pad(n, width)} | ${lines[n - 1] ?? ""}`);
  return out.join("\n");
}

function mergeRanges(ranges: Array<[number, number]>): Array<[number, number]> {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const r of sorted) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

function truncateToTokens(text: string, maxTokens: number): string {
  const maxChars = maxTokens * 4;
  if (text.length <= maxChars) return text;
  const cut = text.lastIndexOf("\n", maxChars);
  return `${text.slice(0, cut > 0 ? cut : maxChars)}\n… [truncated to fit token budget]`;
}

/**
 * Build the model-facing context for one changed file: the hunks (always first priority),
 * then as much of the new file as the budget allows (whole file, else windows around hunks).
 */
export function buildFileContext(file: DiffFile, content: string | undefined, opts: BuildContextOptions): FileContext {
  const windowLines = opts.windowLines ?? 40;
  const changedRanges = mergeRanges(
    file.hunks
      .filter((h) => h.newLines > 0)
      .map((h): [number, number] => [h.newStart, h.newStart + h.newLines - 1]),
  );

  // 1. Hunks, in order, until the budget is exhausted.
  let truncated = false;
  const rendered: string[] = [];
  let used = 0;
  for (const hunk of file.hunks) {
    const text = renderHunk(hunk);
    const t = estimateTokens(text);
    if (used + t > opts.maxTokens) {
      truncated = true;
      if (rendered.length === 0) rendered.push(truncateToTokens(text, opts.maxTokens));
      break;
    }
    rendered.push(text);
    used += t;
  }
  const diffText = rendered.join("\n");
  const diffTokens = estimateTokens(diffText);

  // 2. Source context from the new file.
  let sourceText: string | undefined;
  let sourceMode: FileContextMode = "none";
  const remaining = opts.maxTokens - diffTokens;
  if (content !== undefined && remaining >= MIN_SOURCE_TOKENS && !truncated) {
    const lines = content.split(/\r?\n/);
    const full = renderSourceLines(lines, 1, lines.length);
    if (estimateTokens(full) <= remaining) {
      sourceText = full;
      sourceMode = "full";
    } else {
      const windows = mergeRanges(
        changedRanges.map(([s, e]): [number, number] => [
          Math.max(1, s - windowLines),
          Math.min(lines.length, e + windowLines),
        ]),
      );
      const text = windows.map(([s, e]) => renderSourceLines(lines, s, e)).join("\n…\n");
      sourceText = truncateToTokens(text, remaining);
      sourceMode = "windows";
      truncated = sourceText.length < text.length;
    }
  }

  return {
    path: file.path,
    status: file.status,
    oldPath: file.oldPath,
    diffText,
    sourceText,
    sourceMode,
    tokens: diffTokens + (sourceText ? estimateTokens(sourceText) : 0),
    truncated,
    changedRanges,
  };
}
