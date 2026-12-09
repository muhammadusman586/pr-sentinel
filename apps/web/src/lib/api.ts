import {
  BenchRunDTO,
  BenchRunDetailDTO,
  FindingDTO,
  HealthDTO,
  Paginated,
  RepoDTO,
  ReviewDetailDTO,
  ReviewSummaryDTO,
  StatsDTO,
  type Feedback,
  type ReviewStatus,
} from "@pr-sentinel/shared";
import { z } from "zod";

import { MockHttpError, mockRequest } from "@/lib/mocks/handlers";

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
export const FORCE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === "true";
/**
 * Optional admin bearer token for apps/api (ADMIN_TOKEN). Inlined into the client
 * bundle, so only use it for local development until real auth lands.
 */
const API_TOKEN = process.env.NEXT_PUBLIC_API_TOKEN;

const REQUEST_TIMEOUT_MS = 8_000;
/** After a network failure, skip the real API for this long before probing again. */
const UNREACHABLE_BACKOFF_MS = 30_000;

/* ------------------------------------------------------------------ */
/* Data-source tracking (live API vs. mock fixtures)                   */
/* ------------------------------------------------------------------ */

export type DataSource = "api" | "mock";
type DataSourceState = { source: DataSource; reason: "forced" | "unreachable" | null };

const INITIAL_DATA_SOURCE: DataSourceState = FORCE_MOCKS
  ? { source: "mock", reason: "forced" }
  : { source: "api", reason: null };

let dataSource: DataSourceState = INITIAL_DATA_SOURCE;
let unreachableUntil = 0;
const listeners = new Set<() => void>();

function setDataSource(next: DataSourceState) {
  if (next.source === dataSource.source && next.reason === dataSource.reason) return;
  dataSource = next;
  listeners.forEach((listener) => listener());
}

export const dataSourceStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => dataSource,
  /** Must return a cached value: React compares snapshots by reference. */
  getServerSnapshot: (): DataSourceState => INITIAL_DATA_SOURCE,
};

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly path: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

class NetworkError extends Error {}

/* ------------------------------------------------------------------ */
/* Core request                                                        */
/* ------------------------------------------------------------------ */

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  signal?: AbortSignal;
  /** Non-2xx statuses whose body is still a valid response (e.g. 503 from a degraded /health). */
  acceptStatuses?: number[];
};

function buildHeaders(hasBody: boolean): HeadersInit {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (hasBody) headers["Content-Type"] = "application/json";
  if (API_TOKEN) headers.Authorization = `Bearer ${API_TOKEN}`;
  return headers;
}

async function fetchJson(path: string, { method = "GET", body, signal, acceptStatuses = [] }: RequestOptions): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), REQUEST_TIMEOUT_MS);
  signal?.addEventListener("abort", () => controller.abort(signal.reason), { once: true });

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: buildHeaders(body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    // Caller-initiated aborts (e.g. TanStack Query cancelling) must propagate as-is.
    if (signal?.aborted) throw error;
    throw new NetworkError(error instanceof Error ? error.message : "Network request failed");
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok && !acceptStatuses.includes(response.status)) {
    let message = `${response.status} ${response.statusText}`;
    try {
      // apps/api error envelope: { error: { code, message, details? } }
      const payload = (await response.json()) as { error?: { message?: string } | string; message?: string };
      message = (typeof payload.error === "object" ? payload.error.message : payload.error) ?? payload.message ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, response.status, path);
  }

  return response.status === 204 ? null : response.json();
}

async function viaMock(path: string, options: RequestOptions): Promise<unknown> {
  try {
    return await mockRequest(path, options);
  } catch (error) {
    if (error instanceof MockHttpError) throw new ApiError(error.message, error.status, path);
    throw error;
  }
}

async function request<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, path: string, options: RequestOptions = {}): Promise<T> {
  let payload: unknown;

  if (FORCE_MOCKS || Date.now() < unreachableUntil) {
    payload = await viaMock(path, options);
  } else {
    try {
      payload = await fetchJson(path, options);
      setDataSource({ source: "api", reason: null });
    } catch (error) {
      if (!(error instanceof NetworkError)) throw error;
      // API is down or not started yet: fall back to fixtures so the UI stays usable.
      unreachableUntil = Date.now() + UNREACHABLE_BACKOFF_MS;
      setDataSource({ source: "mock", reason: "unreachable" });
      payload = await viaMock(path, options);
    }
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    console.error(`[api] Response from ${path} did not match the shared contract`, parsed.error.issues);
    throw new ApiError("The API returned data in an unexpected shape", 502, path);
  }
  return parsed.data;
}

/* ------------------------------------------------------------------ */
/* Typed endpoints                                                     */
/* ------------------------------------------------------------------ */

const PaginatedReviews = Paginated(ReviewSummaryDTO);
export type PaginatedReviews = z.infer<typeof PaginatedReviews>;

/** Largest page apps/api serves; small collections (repos, bench runs) are fetched in one go. */
const MAX_PAGE_SIZE = 100;

/** Accepts a `Paginated<T>` envelope (or a bare array) and unwraps it to `T[]`. */
const listOf = <T extends z.ZodTypeAny>(item: T) =>
  z.union([Paginated(item).transform((page) => page.items), z.array(item)]);

export type ReviewFilters = {
  repo?: string;
  status?: ReviewStatus;
  page?: number;
  pageSize?: number;
};

export type RepoPatch = {
  enabled?: boolean;
  settings?: Partial<RepoDTO["settings"]>;
};

function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const api = {
  health: (signal?: AbortSignal) => request(HealthDTO, "/api/health", { signal, acceptStatuses: [503] }),

  stats: (signal?: AbortSignal) => request(StatsDTO, "/api/stats", { signal }),

  repos: (signal?: AbortSignal) =>
    request(listOf(RepoDTO), `/api/repos${toQuery({ pageSize: MAX_PAGE_SIZE })}`, { signal }),

  updateRepo: (id: string, patch: RepoPatch) =>
    request(RepoDTO, `/api/repos/${encodeURIComponent(id)}`, { method: "PATCH", body: patch }),

  reviews: (filters: ReviewFilters = {}, signal?: AbortSignal) =>
    request(PaginatedReviews, `/api/reviews${toQuery(filters)}`, { signal }),

  review: (id: string, signal?: AbortSignal) =>
    request(ReviewDetailDTO, `/api/reviews/${encodeURIComponent(id)}`, { signal }),

  sendFeedback: (findingId: string, feedback: Exclude<Feedback, "none">) =>
    request(FindingDTO.partial().passthrough(), `/api/findings/${encodeURIComponent(findingId)}/feedback`, {
      method: "POST",
      body: { feedback },
    }),

  benchRuns: (signal?: AbortSignal) =>
    request(listOf(BenchRunDTO), `/api/bench/runs${toQuery({ pageSize: MAX_PAGE_SIZE })}`, { signal }),

  benchRun: (id: string, signal?: AbortSignal) =>
    request(BenchRunDetailDTO, `/api/bench/runs/${encodeURIComponent(id)}`, { signal }),
};
