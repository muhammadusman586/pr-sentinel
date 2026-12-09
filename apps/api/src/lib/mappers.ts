import type { BenchCase, BenchRun, Category as DbCategory, Finding, Repository, Review } from "@prisma/client";
import {
  RepoSettings,
  type BenchCaseDTO,
  type BenchRunDTO,
  type BenchRunDetailDTO,
  type Category,
  type FindingDTO,
  type RepoDTO,
  type ReviewDetailDTO,
  type ReviewSummaryDTO,
} from "@pr-sentinel/shared";

export const DEFAULT_REPO_SETTINGS: RepoSettings = { confidenceThreshold: 0.6, ignorePaths: [] };

/** Prisma enums cannot contain "-", so error-handling is stored as error_handling. */
export function categoryToDb(c: Category): DbCategory {
  return c === "error-handling" ? "error_handling" : c;
}
export function categoryFromDb(c: DbCategory): Category {
  return c === "error_handling" ? "error-handling" : c;
}

export function parseRepoSettings(value: unknown): RepoSettings {
  const parsed = RepoSettings.partial().safeParse(value);
  return { ...DEFAULT_REPO_SETTINGS, ...(parsed.success ? parsed.data : {}) };
}

export function toRepoDTO(repo: Repository & { _count?: { reviews: number } }): RepoDTO {
  return {
    id: repo.id,
    fullName: repo.fullName,
    enabled: repo.enabled,
    settings: parseRepoSettings(repo.settings),
    reviewsCount: repo._count?.reviews ?? 0,
  };
}

export function toFindingDTO(f: Finding): FindingDTO {
  return {
    id: f.id,
    file: f.file,
    startLine: f.startLine,
    endLine: f.endLine,
    severity: f.severity,
    category: categoryFromDb(f.category),
    title: f.title,
    explanation: f.explanation,
    ...(f.suggestion ? { suggestion: f.suggestion } : {}),
    confidence: f.confidence,
    feedback: f.feedback,
    githubCommentId: f.githubCommentId === null ? null : Number(f.githubCommentId),
  };
}

type ReviewWithRepo = Review & { repo: Pick<Repository, "fullName">; _count?: { findings: number } };

export function toReviewSummaryDTO(r: ReviewWithRepo, findingsCount?: number): ReviewSummaryDTO {
  return {
    id: r.id,
    repoFullName: r.repo.fullName,
    prNumber: r.prNumber,
    prTitle: r.prTitle,
    headSha: r.headSha,
    status: r.status,
    model: r.model,
    findingsCount: findingsCount ?? r._count?.findings ?? 0,
    costUsd: r.costUsd,
    latencyMs: r.latencyMs,
    createdAt: r.createdAt.toISOString(),
  };
}

export function toReviewDetailDTO(r: ReviewWithRepo & { findings: Finding[] }): ReviewDetailDTO {
  return { ...toReviewSummaryDTO(r, r.findings.length), findings: r.findings.map(toFindingDTO) };
}

function benchConfig(run: BenchRun): Record<string, unknown> {
  return typeof run.config === "object" && run.config !== null && !Array.isArray(run.config)
    ? (run.config as Record<string, unknown>)
    : {};
}

export function toBenchRunDTO(run: BenchRun): BenchRunDTO {
  const config = benchConfig(run);
  return {
    id: run.id,
    datasetVersion: run.datasetVersion,
    model: typeof config.model === "string" ? config.model : "unknown",
    selfCheck: config.selfCheck === true,
    recall: run.recall,
    precision: run.precision,
    fpPerCleanPr: run.fpPerPr,
    avgCostUsd: run.avgCostUsd,
    p50LatencyMs: run.p50LatencyMs,
    createdAt: run.createdAt.toISOString(),
  };
}

export function toBenchCaseDTO(c: BenchCase): BenchCaseDTO {
  return {
    id: c.id,
    caseId: c.caseId,
    kind: c.kind,
    repo: c.repo,
    title: c.title,
    hit: c.hit,
    findingsCount: c.findingsCount,
    falsePositives: c.falsePositives,
    costUsd: c.costUsd,
    latencyMs: c.latencyMs,
    notes: c.notes,
  };
}

export function toBenchRunDetailDTO(run: BenchRun & { cases: BenchCase[] }): BenchRunDetailDTO {
  return {
    ...toBenchRunDTO(run),
    avgLatencyMs: run.avgLatencyMs,
    p95LatencyMs: run.p95LatencyMs,
    config: benchConfig(run),
    cases: run.cases.map(toBenchCaseDTO),
  };
}
