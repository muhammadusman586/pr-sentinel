import parseDiff from "parse-diff";
import picomatch from "picomatch";

export type FileStatus = "added" | "modified" | "deleted" | "renamed";

export interface DiffLine {
  type: "add" | "del" | "context";
  /** Line content without the leading `+`, `-` or space. */
  content: string;
  /** Line number in the old file (context and deleted lines). */
  oldLine?: number;
  /** Line number in the new file (context and added lines). */
  newLine?: number;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface DiffFile {
  /** Path in the new tree (or the old path for deleted files). */
  path: string;
  oldPath?: string;
  status: FileStatus;
  binary: boolean;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
}

export type SkipReason =
  | "deleted"
  | "binary"
  | "lockfile"
  | "generated"
  | "minified"
  | "secret"
  | "ignored"
  | "empty"
  | "token-budget";

export interface SkippedFile {
  path: string;
  reason: SkipReason;
}

const DEV_NULL = "/dev/null";

function stripPrefix(p: string): string {
  return p.replace(/^[ab]\//, "");
}

/** Paths whose diff section only says "Binary files ... differ" or carries a GIT binary patch. */
function findBinaryPaths(raw: string): Set<string> {
  const binary = new Set<string>();
  let current: string | undefined;
  for (const line of raw.split(/\r?\n/)) {
    const header = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (header) {
      current = header[2];
      continue;
    }
    const m = /^Binary files (.+?) and (.+?) differ$/.exec(line);
    if (m) {
      const to = m[2] === DEV_NULL ? m[1] : m[2];
      if (to) binary.add(stripPrefix(to));
      continue;
    }
    if (line === "GIT binary patch" && current) binary.add(current);
  }
  return binary;
}

/** Parse a unified diff (as produced by `git diff` or GitHub's `.diff` media type). */
export function parseUnifiedDiff(raw: string): DiffFile[] {
  const binaryPaths = findBinaryPaths(raw);

  return parseDiff(raw).map((file): DiffFile => {
    const from = file.from && file.from !== DEV_NULL ? stripPrefix(file.from) : undefined;
    const to = file.to && file.to !== DEV_NULL ? stripPrefix(file.to) : undefined;
    const deleted = file.deleted === true || (!to && !!from);
    const path = (deleted ? from : to) ?? from ?? "unknown";

    let status: FileStatus = "modified";
    if (deleted) status = "deleted";
    else if (file.new === true || !from) status = "added";
    else if (from && to && from !== to) status = "renamed";

    const hunks: DiffHunk[] = file.chunks.map((chunk) => ({
      header: chunk.content,
      oldStart: chunk.oldStart,
      oldLines: chunk.oldLines,
      newStart: chunk.newStart,
      newLines: chunk.newLines,
      lines: chunk.changes.map((change): DiffLine => {
        const content = change.content.slice(1);
        switch (change.type) {
          case "add":
            return { type: "add", content, newLine: change.ln };
          case "del":
            return { type: "del", content, oldLine: change.ln };
          default:
            return { type: "context", content, oldLine: change.ln1, newLine: change.ln2 };
        }
      }),
    }));

    return {
      path,
      oldPath: status === "renamed" ? from : undefined,
      status,
      binary: binaryPaths.has(path) || (from !== undefined && binaryPaths.has(from)),
      additions: file.additions,
      deletions: file.deletions,
      hunks,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Skip rules                                                          */
/* ------------------------------------------------------------------ */

const LOCKFILES = new Set([
  "package-lock.json",
  "npm-shrinkwrap.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "bun.lock",
  "bun.lockb",
  "Cargo.lock",
  "Gemfile.lock",
  "composer.lock",
  "poetry.lock",
  "Pipfile.lock",
  "uv.lock",
  "go.sum",
  "flake.lock",
  "packages.lock.json",
  "mix.lock",
  "pubspec.lock",
  "Podfile.lock",
]);

const GENERATED_GLOBS = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/out/**",
  "**/.next/**",
  "**/coverage/**",
  "**/vendor/**",
  "**/__generated__/**",
  "**/generated/**",
  "**/*.generated.*",
  "**/*.gen.*",
  "**/*.pb.go",
  "**/*_pb2.py",
  "**/*_pb2_grpc.py",
  "**/*.pb.ts",
  "**/*.snap",
  "**/*.d.ts.map",
];

const MINIFIED_GLOBS = ["**/*.min.js", "**/*.min.mjs", "**/*.min.css", "**/*.map", "**/*.bundle.js"];

const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "bmp", "tiff", "psd",
  "pdf", "zip", "gz", "tgz", "bz2", "xz", "7z", "rar", "jar", "war",
  "woff", "woff2", "ttf", "otf", "eot",
  "mp3", "mp4", "mov", "avi", "webm", "wav", "ogg", "flac",
  "exe", "dll", "so", "dylib", "bin", "o", "a", "class", "pyc", "wasm",
  "sqlite", "db", "parquet", "onnx", "pt", "h5",
]);

const SECRET_GLOBS = [
  "**/.env",
  "**/.env.*",
  "**/*.env",
  "**/.envrc",
  "**/*.pem",
  "**/*.key",
  "**/*.p12",
  "**/*.pfx",
  "**/*.jks",
  "**/*.keystore",
  "**/*.kdbx",
  "**/id_rsa*",
  "**/id_dsa*",
  "**/id_ecdsa*",
  "**/id_ed25519*",
  "**/.npmrc",
  "**/.pypirc",
  "**/.netrc",
  "**/.htpasswd",
  "**/credentials",
  "**/credentials.json",
  "**/service-account*.json",
  "**/secrets.*",
  "**/*.secret",
  "**/*.secrets",
  "**/.aws/**",
  "**/.ssh/**",
];

/** Allowed despite matching a secret glob: templates that are meant to be committed. */
const SECRET_ALLOWLIST = ["**/.env.example", "**/.env.sample", "**/.env.template", "**/*.env.example"];

const globOpts = { dot: true, nocase: true } as const;
const isGenerated = picomatch(GENERATED_GLOBS, globOpts);
const isMinified = picomatch(MINIFIED_GLOBS, globOpts);
const isSecret = picomatch(SECRET_GLOBS, globOpts);
const isSecretAllowed = picomatch(SECRET_ALLOWLIST, globOpts);

/** Minified/generated content detection: very long added lines. */
const MAX_REASONABLE_LINE_LENGTH = 1000;

function basename(p: string): string {
  return p.slice(p.lastIndexOf("/") + 1);
}

function extension(p: string): string {
  const name = basename(p);
  const dot = name.lastIndexOf(".");
  return dot <= 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Classify a path alone (no diff content needed). Returns a reason to skip, or null. */
export function skipReasonForPath(path: string, ignorePaths: readonly string[] = []): SkipReason | null {
  if (isSecret(path) && !isSecretAllowed(path)) return "secret";
  if (ignorePaths.length > 0 && picomatch(ignorePaths as string[], globOpts)(path)) return "ignored";
  if (LOCKFILES.has(basename(path)) || path.endsWith(".lock")) return "lockfile";
  if (BINARY_EXTENSIONS.has(extension(path))) return "binary";
  if (isMinified(path)) return "minified";
  if (isGenerated(path)) return "generated";
  return null;
}

/** Decide whether a parsed diff file should be sent to the model. */
export function skipReasonForFile(file: DiffFile, ignorePaths: readonly string[] = []): SkipReason | null {
  const byPath = skipReasonForPath(file.path, ignorePaths);
  if (byPath) return byPath;
  if (file.status === "deleted") return "deleted";
  if (file.binary) return "binary";
  if (file.hunks.length === 0 || file.additions === 0) return "empty";
  const added = file.hunks.flatMap((h) => h.lines.filter((l) => l.type === "add"));
  if (added.some((l) => l.content.length > MAX_REASONABLE_LINE_LENGTH)) return "minified";
  return null;
}

/**
 * New-file line numbers that GitHub accepts for inline review comments
 * (added and context lines inside a hunk, RIGHT side).
 */
export function commentableLines(file: DiffFile): Set<number> {
  const lines = new Set<number>();
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.newLine !== undefined) lines.add(line.newLine);
    }
  }
  return lines;
}

/** Lines added in the new file. */
export function addedLines(file: DiffFile): Set<number> {
  const lines = new Set<number>();
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.type === "add" && line.newLine !== undefined) lines.add(line.newLine);
    }
  }
  return lines;
}
