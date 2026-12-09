import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  addedLines,
  buildFileContext,
  commentableLines,
  parseUnifiedDiff,
  skipReasonForFile,
  skipReasonForPath,
} from "../src/index.js";

const patch = readFileSync(new URL("./fixtures/sample.patch", import.meta.url), "utf8");

describe("parseUnifiedDiff", () => {
  const files = parseUnifiedDiff(patch);
  const byPath = Object.fromEntries(files.map((f) => [f.path, f]));

  it("parses every file with status", () => {
    expect(files.map((f) => [f.path, f.status])).toEqual([
      ["src/cart.ts", "modified"],
      ["src/db.ts", "added"],
      ["pnpm-lock.yaml", "modified"],
      [".env.production", "modified"],
      ["public/logo.png", "added"],
      ["src/legacy.ts", "deleted"],
    ]);
  });

  it("tracks new-file line numbers for added and context lines", () => {
    const cart = byPath["src/cart.ts"]!;
    expect(cart.additions).toBe(6);
    expect(cart.deletions).toBe(2);
    const hunk = cart.hunks[0]!;
    expect(hunk.newStart).toBe(1);
    const loop = hunk.lines.find((l) => l.content.includes("i <= items.length"));
    expect(loop).toMatchObject({ type: "add", newLine: 8 });
    const removed = hunk.lines.find((l) => l.type === "del");
    expect(removed?.newLine).toBeUndefined();
    expect(removed?.oldLine).toBe(6);
    expect([...addedLines(cart)]).toEqual([6, 7, 8, 9, 10, 11]);
    expect(commentableLines(cart).has(1)).toBe(true);
  });

  it("detects binary files", () => {
    expect(byPath["public/logo.png"]!.binary).toBe(true);
  });

  it("detects renames", () => {
    const [file] = parseUnifiedDiff(
      "diff --git a/old.ts b/new.ts\nsimilarity index 90%\nrename from old.ts\nrename to new.ts\n--- a/old.ts\n+++ b/new.ts\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n",
    );
    expect(file).toMatchObject({ path: "new.ts", oldPath: "old.ts", status: "renamed" });
  });

  it("returns [] for an empty diff", () => {
    expect(parseUnifiedDiff("")).toEqual([]);
  });
});

describe("skip rules", () => {
  const files = parseUnifiedDiff(patch);
  const reasons = Object.fromEntries(files.map((f) => [f.path, skipReasonForFile(f)]));

  it("keeps source files and skips lockfiles, secrets, binaries and deletions", () => {
    expect(reasons).toEqual({
      "src/cart.ts": null,
      "src/db.ts": null,
      "pnpm-lock.yaml": "lockfile",
      ".env.production": "secret",
      "public/logo.png": "binary",
      "src/legacy.ts": "deleted",
    });
  });

  it.each([
    ["package-lock.json", "lockfile"],
    ["services/api/go.sum", "lockfile"],
    ["dist/index.js", "generated"],
    ["src/__generated__/schema.ts", "generated"],
    ["api/user.pb.go", "generated"],
    ["src/__snapshots__/a.test.ts.snap", "generated"],
    ["public/vendor.min.js", "minified"],
    ["app.js.map", "minified"],
    [".env", "secret"],
    ["config/.env.local", "secret"],
    ["certs/server.pem", "secret"],
    ["deploy/id_rsa", "secret"],
    [".npmrc", "secret"],
    ["fonts/Inter.woff2", "binary"],
  ])("%s -> %s", (path, reason) => {
    expect(skipReasonForPath(path)).toBe(reason);
  });

  it.each(["src/index.ts", ".env.example", "README.md", "src/builder.ts", "app/env.ts"])("keeps %s", (path) => {
    expect(skipReasonForPath(path)).toBeNull();
  });

  it("applies repo ignore globs", () => {
    expect(skipReasonForPath("docs/guide.md", ["docs/**"])).toBe("ignored");
    expect(skipReasonForPath("src/a.ts", ["docs/**"])).toBeNull();
  });

  it("skips files with extremely long added lines as minified", () => {
    const long = "x".repeat(1500);
    const [file] = parseUnifiedDiff(`diff --git a/a.js b/a.js\n--- a/a.js\n+++ b/a.js\n@@ -1 +1 @@\n-a\n+${long}\n`);
    expect(skipReasonForFile(file!)).toBe("minified");
  });
});

describe("buildFileContext", () => {
  const cart = parseUnifiedDiff(patch)[0]!;
  const content = [
    "export interface Item {",
    "  price: number;",
    "  qty: number;",
    "}",
    "",
    "export function total(items: Item[], discount?: number): number {",
    "  let sum = 0;",
    "  for (let i = 0; i <= items.length; i++) {",
    "    sum += items[i].price * items[i].qty;",
    "  }",
    "  return discount ? sum - sum * discount : sum;",
    "}",
  ].join("\n");

  it("includes numbered hunks and the full file when it fits", () => {
    const ctx = buildFileContext(cart, content, { maxTokens: 4000 });
    expect(ctx.sourceMode).toBe("full");
    expect(ctx.diffText).toContain(" 8 +   for (let i = 0; i <= items.length; i++) {");
    expect(ctx.sourceText).toContain(" 8 |   for (let i = 0; i <= items.length; i++) {");
    expect(ctx.changedRanges).toEqual([[1, 16]]);
    expect(ctx.truncated).toBe(false);
  });

  it("falls back to hunks only when there is no content", () => {
    const ctx = buildFileContext(cart, undefined, { maxTokens: 4000 });
    expect(ctx.sourceMode).toBe("none");
    expect(ctx.sourceText).toBeUndefined();
  });

  it("uses windows around hunks when the full file is too large", () => {
    const big = Array.from({ length: 3000 }, (_, i) => `const line${i} = ${i}; // padding padding padding`).join("\n");
    const ctx = buildFileContext(cart, big, { maxTokens: 2500, windowLines: 10 });
    expect(ctx.sourceMode).toBe("windows");
    expect(ctx.tokens).toBeLessThanOrEqual(2600);
    expect(ctx.sourceText).not.toContain("line2999");
  });

  it("truncates hunks that exceed the budget", () => {
    const ctx = buildFileContext(cart, content, { maxTokens: 20 });
    expect(ctx.truncated).toBe(true);
    expect(ctx.sourceMode).toBe("none");
  });
});
