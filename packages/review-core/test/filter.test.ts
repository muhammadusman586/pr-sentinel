import { describe, expect, it } from "vitest";
import type { Finding } from "@pr-sentinel/shared";
import { filterFindings, findingId, isDuplicate } from "../src/index.js";

function finding(overrides: Partial<Finding> = {}): Finding {
  const base = {
    file: "src/a.ts",
    startLine: 10,
    endLine: 10,
    severity: "medium" as const,
    category: "bug" as const,
    title: "Possible null dereference of user",
    explanation: "user can be undefined when the lookup misses.",
    confidence: 0.8,
    ...overrides,
  };
  return { id: findingId(base), ...base, ...overrides };
}

describe("filterFindings", () => {
  const opts = { minConfidence: 0.6, maxFindings: 10 };

  it("drops findings below the confidence threshold", () => {
    const out = filterFindings([finding({ confidence: 0.59 }), finding({ startLine: 40, endLine: 40, title: "Other", confidence: 0.6 })], opts);
    expect(out).toHaveLength(1);
    expect(out[0]!.confidence).toBe(0.6);
  });

  it("dedupes overlapping findings about the same issue, keeping the strongest", () => {
    const weak = finding({ confidence: 0.7, title: "Null dereference of user possible" });
    const strong = finding({ startLine: 11, endLine: 11, confidence: 0.95, title: "Possible null dereference of `user`" });
    const out = filterFindings([weak, strong], opts);
    expect(out).toEqual([strong]);
  });

  it("keeps distinct issues on the same lines", () => {
    const a = finding();
    const b = finding({ category: "security", title: "SQL injection via string interpolation" });
    expect(isDuplicate(a, b)).toBe(false);
    expect(filterFindings([a, b], opts)).toHaveLength(2);
  });

  it("does not dedupe the same title in different files", () => {
    expect(filterFindings([finding(), finding({ file: "src/b.ts" })], opts)).toHaveLength(2);
  });

  it("sorts by severity then confidence and caps the result", () => {
    const items = [
      finding({ startLine: 1, endLine: 1, title: "low one", severity: "low", confidence: 0.99 }),
      finding({ startLine: 20, endLine: 20, title: "critical one", severity: "critical", confidence: 0.7 }),
      finding({ startLine: 40, endLine: 40, title: "high one", severity: "high", confidence: 0.9 }),
      finding({ startLine: 60, endLine: 60, title: "high two", severity: "high", confidence: 0.95 }),
    ];
    const out = filterFindings(items, { minConfidence: 0, maxFindings: 3 });
    expect(out.map((f) => f.title)).toEqual(["critical one", "high two", "high one"]);
  });

  it("honours minSeverity", () => {
    const out = filterFindings(
      [finding({ severity: "low", title: "nit" }), finding({ startLine: 50, endLine: 50, severity: "high", title: "bug" })],
      { ...opts, minSeverity: "medium" },
    );
    expect(out.map((f) => f.title)).toEqual(["bug"]);
  });
});

describe("findingId", () => {
  it("is stable and ignores title punctuation/case", () => {
    const a = findingId({ file: "a.ts", startLine: 1, endLine: 2, title: "Off-by-one in loop" });
    const b = findingId({ file: "a.ts", startLine: 1, endLine: 2, title: "off by one in loop!" });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
  });
});
