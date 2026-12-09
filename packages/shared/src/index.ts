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

/* ---------- API inputs, bench detail and envelopes (added for apps/api) ---------- */
export const RepoSettings = z.object({
  confidenceThreshold: z.number().min(0).max(1),
  ignorePaths: z.array(z.string()),
});

export const UpdateRepoInput = z
  .object({
    enabled: z.boolean().optional(),
    settings: RepoSettings.partial().optional(),
  })
  .refine((v) => v.enabled !== undefined || v.settings !== undefined, { message: "Nothing to update" });

export const FeedbackInput = z.object({ feedback: z.enum(["useful", "false_positive"]) });

export const ReviewListQuery = z.object({
  repo: z.string().optional(),
  status: ReviewStatus.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const BenchCaseKind = z.enum(["buggy", "clean"]);
export const BenchCaseDTO = z.object({
  id: z.string(),
  caseId: z.string(),
  kind: BenchCaseKind,
  repo: z.string(),
  title: z.string(),
  hit: z.boolean(),
  findingsCount: z.number().int(),
  falsePositives: z.number().int(),
  costUsd: z.number(),
  latencyMs: z.number().int(),
  notes: z.string().nullable(),
});
export const BenchRunDetailDTO = BenchRunDTO.extend({
  avgLatencyMs: z.number(),
  p95LatencyMs: z.number(),
  config: z.record(z.unknown()),
  cases: z.array(BenchCaseDTO),
});

export const HealthDTO = z.object({
  status: z.enum(["ok", "degraded"]),
  db: z.enum(["up", "down"]),
  uptimeSec: z.number(),
  time: z.string(),
  anthropicConfigured: z.boolean().optional(),
  githubAppConfigured: z.boolean().optional(),
});

export const ApiError = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});

export type RepoSettings = z.infer<typeof RepoSettings>;
export type UpdateRepoInput = z.infer<typeof UpdateRepoInput>;
export type FeedbackInput = z.infer<typeof FeedbackInput>;
export type ReviewListQuery = z.infer<typeof ReviewListQuery>;
export type BenchCaseKind = z.infer<typeof BenchCaseKind>;
export type BenchCaseDTO = z.infer<typeof BenchCaseDTO>;
export type BenchRunDetailDTO = z.infer<typeof BenchRunDetailDTO>;
export type HealthDTO = z.infer<typeof HealthDTO>;
export type ApiError = z.infer<typeof ApiError>;
export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number };
