import { z } from "zod";

export const Severity = z.enum(["critical", "high", "medium", "low"]);
export const Category = z.enum(["bug", "security", "performance", "concurrency", "error-handling", "style"]);
export const Feedback = z.enum(["none", "useful", "false_positive"]);
export const ReviewStatus = z.enum(["queued", "running", "done", "failed"]);

export const Finding = z.object({
  id: z.string(),
  file: z.string(),
  startLine: z.number().int(),
  endLine: z.number().int(),
  severity: Severity,
  category: Category,
  title: z.string(),
  explanation: z.string(),
  suggestion: z.string().optional(),
  confidence: z.number().min(0).max(1),
});

export const Usage = z.object({
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
  costUsd: z.number(),
  latencyMs: z.number().int(),
});

export const ReviewResult = z.object({
  findings: z.array(Finding),
  usage: Usage,
  model: z.string(),
});

/* ---------- API DTOs ---------- */
export const FindingDTO = Finding.extend({ feedback: Feedback, githubCommentId: z.number().nullable().optional() });

export const ReviewSummaryDTO = z.object({
  id: z.string(),
  repoFullName: z.string(),
  prNumber: z.number().int(),
  prTitle: z.string(),
  headSha: z.string(),
  status: ReviewStatus,
  model: z.string(),
  findingsCount: z.number().int(),
  costUsd: z.number(),
  latencyMs: z.number().int(),
  createdAt: z.string(),
});
export const ReviewDetailDTO = ReviewSummaryDTO.extend({ findings: z.array(FindingDTO) });

export const RepoDTO = z.object({
  id: z.string(),
  fullName: z.string(),
  enabled: z.boolean(),
  settings: z.object({ confidenceThreshold: z.number(), ignorePaths: z.array(z.string()) }),
  reviewsCount: z.number().int(),
});

export const StatsDTO = z.object({
  totalReviews: z.number().int(),
  totalFindings: z.number().int(),
  totalCostUsd: z.number(),
  falsePositiveRate: z.number(),
  reviewsByDay: z.array(z.object({ date: z.string(), reviews: z.number().int(), findings: z.number().int() })),
});

export const BenchRunDTO = z.object({
  id: z.string(),
  datasetVersion: z.string(),
  model: z.string(),
  selfCheck: z.boolean(),
  recall: z.number(),
  precision: z.number(),
  fpPerCleanPr: z.number(),
  avgCostUsd: z.number(),
  p50LatencyMs: z.number(),
  createdAt: z.string(),
});

export const Paginated = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ items: z.array(item), total: z.number().int(), page: z.number().int(), pageSize: z.number().int() });

export type Severity = z.infer<typeof Severity>;
export type Category = z.infer<typeof Category>;
export type Feedback = z.infer<typeof Feedback>;
export type ReviewStatus = z.infer<typeof ReviewStatus>;
export type Finding = z.infer<typeof Finding>;
export type Usage = z.infer<typeof Usage>;
export type ReviewResult = z.infer<typeof ReviewResult>;
export type FindingDTO = z.infer<typeof FindingDTO>;
export type ReviewSummaryDTO = z.infer<typeof ReviewSummaryDTO>;
export type ReviewDetailDTO = z.infer<typeof ReviewDetailDTO>;
export type RepoDTO = z.infer<typeof RepoDTO>;
export type StatsDTO = z.infer<typeof StatsDTO>;
export type BenchRunDTO = z.infer<typeof BenchRunDTO>;
