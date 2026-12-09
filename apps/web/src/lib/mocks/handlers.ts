import type {
  BenchRunDTO,
  BenchRunDetailDTO,
  HealthDTO,
  Paginated,
  Feedback,
  FindingDTO,
  RepoDTO,
  ReviewDetailDTO,
  ReviewSummaryDTO,
  StatsDTO,
} from "@pr-sentinel/shared";

import { benchRuns, getBenchRunDetail, repos, reviews } from "./fixtures";

/**
 * In-memory mock backend. Implements the REST contract from docs/ARCHITECTURE.md §4
 * so the UI is fully usable without apps/api running. Mutations persist for the
 * lifetime of the browser tab.
 */

export class MockHttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const MOCK_LATENCY_MS = 350;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function toSummary(review: ReviewDetailDTO): ReviewSummaryDTO {
  const { findings, ...summary } = review;
  void findings;
  return summary;
}

function computeStats(): StatsDTO {
  const done = reviews.filter((review) => review.status === "done");
  const findings = done.flatMap((review) => review.findings);
  const rated = findings.filter((finding) => finding.feedback !== "none");
  const falsePositives = rated.filter((finding) => finding.feedback === "false_positive").length;

  const days = new Map<string, { reviews: number; findings: number }>();
  const today = new Date();
  for (let offset = 29; offset >= 0; offset--) {
    const day = new Date(today);
    day.setDate(today.getDate() - offset);
    days.set(day.toISOString().slice(0, 10), { reviews: 0, findings: 0 });
  }
  for (const review of reviews) {
    const bucket = days.get(review.createdAt.slice(0, 10));
    if (bucket) {
      bucket.reviews += 1;
      bucket.findings += review.findingsCount;
    }
  }

  return {
    totalReviews: reviews.length,
    totalFindings: findings.length,
    totalCostUsd: Math.round(reviews.reduce((sum, review) => sum + review.costUsd, 0) * 100) / 100,
    falsePositiveRate: rated.length ? falsePositives / rated.length : 0,
    reviewsByDay: [...days.entries()].map(([date, counts]) => ({ date, ...counts })),
  };
}

/** Mirrors apps/api pagination: `?page=1&pageSize=20`, pageSize capped at 100. */
function paginate<T>(items: T[], url: URL): Paginated<T> {
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 20));
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize };
}

type Handler = (match: RegExpMatchArray, url: URL, body: unknown) => unknown;

const routes: { method: string; pattern: RegExp; handler: Handler }[] = [
  {
    method: "GET",
    pattern: /^\/api\/health$/,
    handler: (): HealthDTO => ({
      status: "ok",
      db: "up",
      uptimeSec: Math.round(performance.now() / 1000),
      time: new Date().toISOString(),
      anthropicConfigured: true,
      githubAppConfigured: false,
    }),
  },
  { method: "GET", pattern: /^\/api\/stats$/, handler: () => computeStats() },
  { method: "GET", pattern: /^\/api\/repos$/, handler: (_match, url): Paginated<RepoDTO> => paginate(repos, url) },
  {
    method: "PATCH",
    pattern: /^\/api\/repos\/([^/]+)$/,
    handler: ([, id], _url, body) => {
      const repo = repos.find((candidate) => candidate.id === id);
      if (!repo) throw new MockHttpError(404, "Repository not found");
      const patch = (body ?? {}) as Partial<Pick<RepoDTO, "enabled">> & { settings?: Partial<RepoDTO["settings"]> };
      if (typeof patch.enabled === "boolean") repo.enabled = patch.enabled;
      if (patch.settings) repo.settings = { ...repo.settings, ...patch.settings };
      return repo;
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/reviews$/,
    handler: (_match, url): Paginated<ReviewSummaryDTO> => {
      const repo = url.searchParams.get("repo");
      const status = url.searchParams.get("status");
      // Like apps/api, `repo` matches either the repository id or its full name.
      const repoFullName = repos.find((candidate) => candidate.id === repo)?.fullName ?? repo;
      const filtered = reviews.filter(
        (review) => (!repoFullName || review.repoFullName === repoFullName) && (!status || review.status === status),
      );
      return paginate(filtered.map(toSummary), url);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/reviews\/([^/]+)$/,
    handler: ([, id]) => {
      const review = reviews.find((candidate) => candidate.id === id);
      if (!review) throw new MockHttpError(404, "Review not found");
      return review;
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/findings\/([^/]+)\/feedback$/,
    handler: ([, id], _url, body) => {
      const feedback = (body as { feedback?: Feedback } | undefined)?.feedback;
      if (feedback !== "useful" && feedback !== "false_positive" && feedback !== "none") {
        throw new MockHttpError(400, "Invalid feedback value");
      }
      let finding: FindingDTO | undefined;
      for (const review of reviews) {
        finding = review.findings.find((candidate) => candidate.id === id);
        if (finding) break;
      }
      if (!finding) throw new MockHttpError(404, "Finding not found");
      finding.feedback = feedback;
      return finding;
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/bench\/runs$/,
    handler: (_match, url): Paginated<BenchRunDTO> => paginate(benchRuns, url),
  },
  {
    method: "GET",
    pattern: /^\/api\/bench\/runs\/([^/]+)$/,
    handler: ([, id]): BenchRunDetailDTO => {
      const run = getBenchRunDetail(id);
      if (!run) throw new MockHttpError(404, "Benchmark run not found");
      return run;
    },
  },
];

export async function mockRequest(path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
  const url = new URL(path, "http://mock.local");
  const method = (init.method ?? "GET").toUpperCase();
  await sleep(MOCK_LATENCY_MS);

  for (const route of routes) {
    if (route.method !== method) continue;
    const match = url.pathname.match(route.pattern);
    if (match) {
      // Return a deep copy so callers can't mutate the store by accident.
      return structuredClone(route.handler(match, url, init.body));
    }
  }
  throw new MockHttpError(404, `No mock handler for ${method} ${url.pathname}`);
}
