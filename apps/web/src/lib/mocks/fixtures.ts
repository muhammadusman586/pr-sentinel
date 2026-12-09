import type {
  BenchCaseDTO,
  BenchRunDTO,
  BenchRunDetailDTO,
  Category,
  Feedback,
  FindingDTO,
  RepoDTO,
  ReviewDetailDTO,
  ReviewStatus,
  Severity,
} from "@pr-sentinel/shared";

/**
 * Deterministic, realistic fixtures that mirror the DTOs in @pr-sentinel/shared.
 * Used when NEXT_PUBLIC_USE_MOCKS=true or when the API is unreachable.
 */

/* ---------- deterministic PRNG (mulberry32) ---------- */
function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = createRandom(20261209);
const pick = <T,>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
const between = (min: number, max: number) => min + random() * (max - min);
const intBetween = (min: number, max: number) => Math.floor(between(min, max + 1));
const hex = (length: number) =>
  Array.from({ length }, () => Math.floor(random() * 16).toString(16)).join("");

export const MODELS = {
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
} as const;

/* ---------- repositories ---------- */
export const repos: RepoDTO[] = [
  { id: "repo_01", fullName: "acme/payments-api", enabled: true, settings: { confidenceThreshold: 0.7, ignorePaths: ["**/*.snap", "migrations/**"] }, reviewsCount: 0 },
  { id: "repo_02", fullName: "acme/web-dashboard", enabled: true, settings: { confidenceThreshold: 0.65, ignorePaths: ["public/**", "**/*.generated.ts"] }, reviewsCount: 0 },
  { id: "repo_03", fullName: "acme/ingest-worker", enabled: true, settings: { confidenceThreshold: 0.75, ignorePaths: [] }, reviewsCount: 0 },
  { id: "repo_04", fullName: "acme/mobile-app", enabled: false, settings: { confidenceThreshold: 0.7, ignorePaths: ["ios/Pods/**", "android/build/**"] }, reviewsCount: 0 },
  { id: "repo_05", fullName: "acme/infra-terraform", enabled: true, settings: { confidenceThreshold: 0.8, ignorePaths: [".terraform/**"] }, reviewsCount: 0 },
  { id: "repo_06", fullName: "acme/docs-site", enabled: false, settings: { confidenceThreshold: 0.6, ignorePaths: ["**/*.md"] }, reviewsCount: 0 },
];

/* ---------- finding templates ---------- */
type FindingTemplate = {
  file: string;
  severity: Severity;
  category: Category;
  title: string;
  explanation: string;
  suggestion?: string;
};

const FINDING_TEMPLATES: FindingTemplate[] = [
  {
    file: "src/billing/refund.ts",
    severity: "critical",
    category: "bug",
    title: "Refund amount is applied twice when the webhook retries",
    explanation:
      "`processRefund` credits the customer before persisting the idempotency key. If Stripe retries the webhook after a timeout, the second delivery passes the `existing` check and issues a duplicate credit.",
    suggestion:
      "const inserted = await db.refundEvent.createMany({\n  data: [{ id: event.id }],\n  skipDuplicates: true,\n});\nif (inserted.count === 0) return; // already processed\nawait creditCustomer(event.customerId, event.amount);",
  },
  {
    file: "src/auth/session.ts",
    severity: "high",
    category: "security",
    title: "Session token compared with non-constant-time equality",
    explanation:
      "Comparing secrets with `===` leaks timing information. An attacker can recover the token byte by byte over many requests. Use `crypto.timingSafeEqual` on equal-length buffers.",
    suggestion:
      "const a = Buffer.from(provided);\nconst b = Buffer.from(expected);\nreturn a.length === b.length && crypto.timingSafeEqual(a, b);",
  },
  {
    file: "src/jobs/sync-accounts.ts",
    severity: "high",
    category: "concurrency",
    title: "Race condition: balance read and write are not atomic",
    explanation:
      "Two workers can read the same `balance`, add their delta, and write back, losing one update. Wrap the read-modify-write in a transaction or use an atomic `increment`.",
    suggestion: "await db.account.update({\n  where: { id },\n  data: { balance: { increment: delta } },\n});",
  },
  {
    file: "src/api/routes/users.ts",
    severity: "medium",
    category: "error-handling",
    title: "Unhandled promise rejection in route handler",
    explanation:
      "`getUser` is awaited without a try/catch and Express 4 does not forward async errors. A DB failure will crash the process instead of returning a 500.",
    suggestion: "router.get(\"/:id\", async (req, res, next) => {\n  try {\n    res.json(await getUser(req.params.id));\n  } catch (err) {\n    next(err);\n  }\n});",
  },
  {
    file: "src/components/OrderTable.tsx",
    severity: "medium",
    category: "performance",
    title: "Expensive sort runs on every render",
    explanation:
      "`orders.sort(...)` runs inside the component body and also mutates the prop array in place. Memoize a sorted copy so re-renders from unrelated state stay cheap.",
    suggestion: "const sorted = useMemo(\n  () => [...orders].sort((a, b) => b.createdAt - a.createdAt),\n  [orders],\n);",
  },
  {
    file: "src/lib/pagination.ts",
    severity: "high",
    category: "bug",
    title: "Off-by-one error skips the first item of every page",
    explanation:
      "`offset` is computed as `page * pageSize + 1`. With 1-based pages this skips one row per page and returns an empty last page.",
    suggestion: "const offset = (page - 1) * pageSize;",
  },
  {
    file: "src/db/queries/search.ts",
    severity: "critical",
    category: "security",
    title: "SQL injection through unescaped search term",
    explanation:
      "The `q` parameter is interpolated straight into a raw SQL string. Use a parameterized query; Prisma's tagged `$queryRaw` escapes values automatically.",
    suggestion: "const rows = await prisma.$queryRaw`\n  SELECT * FROM products WHERE name ILIKE ${\"%\" + q + \"%\"}\n`;",
  },
  {
    file: "src/workers/ingest.py",
    severity: "medium",
    category: "error-handling",
    title: "Bare `except` swallows KeyboardInterrupt and SystemExit",
    explanation:
      "A bare `except:` also catches `SystemExit`, so the worker can never shut down cleanly. Catch `Exception` and log it.",
    suggestion: "except Exception:\n    logger.exception(\"ingest failed for %s\", batch_id)\n    raise",
  },
  {
    file: "src/cache/redis.ts",
    severity: "low",
    category: "performance",
    title: "N+1 round-trips when warming the cache",
    explanation:
      "Each key is fetched with its own `GET` inside a loop. `MGET` or a pipeline cuts this down to a single round-trip.",
    suggestion: "const values = await redis.mget(...keys);",
  },
  {
    file: "src/hooks/useDebounce.ts",
    severity: "low",
    category: "bug",
    title: "Timer is not cleared on unmount",
    explanation:
      "The effect never returns a cleanup function, so the timeout can fire after unmount and call `setState` on an unmounted component.",
    suggestion: "useEffect(() => {\n  const id = setTimeout(() => setDebounced(value), delay);\n  return () => clearTimeout(id);\n}, [value, delay]);",
  },
  {
    file: "src/utils/date.ts",
    severity: "low",
    category: "style",
    title: "Prefer a named constant over a magic number",
    explanation: "`86400000` appears three times in this file. A `DAY_MS` constant makes the intent clear and avoids typos.",
  },
  {
    file: "infra/modules/s3/main.tf",
    severity: "high",
    category: "security",
    title: "Bucket policy allows public read access",
    explanation:
      "`block_public_policy = false` together with a `Principal: \"*\"` statement makes every object in this bucket readable by anyone on the internet.",
    suggestion: "block_public_acls       = true\nblock_public_policy     = true\nignore_public_acls      = true\nrestrict_public_buckets = true",
  },
  {
    file: "src/queue/consumer.ts",
    severity: "medium",
    category: "concurrency",
    title: "Message is acknowledged before processing finishes",
    explanation:
      "`ack()` is called before `await handle(msg)`. If the handler throws, the message is lost instead of being redelivered.",
    suggestion: "await handle(msg);\nchannel.ack(msg);",
  },
];

const PR_TITLES = [
  "feat: add partial refunds to billing flow",
  "fix: handle expired sessions gracefully",
  "refactor: extract pagination helpers",
  "feat(search): fuzzy product search",
  "chore: bump prisma to 6.x",
  "perf: memoize order table rows",
  "fix(worker): retry transient ingest failures",
  "feat: per-tenant rate limiting",
  "fix: timezone drift in daily reports",
  "feat(infra): add static assets bucket",
  "refactor: move cache warmers into jobs",
  "fix: debounce search input",
  "feat: export invoices as CSV",
  "fix(auth): rotate refresh tokens on use",
  "feat: webhook replay from dashboard",
  "chore: tighten eslint rules",
];

/* ---------- reviews + findings ---------- */
function buildFindings(reviewId: string, count: number, ageDays: number): FindingDTO[] {
  const used = new Set<number>();
  return Array.from({ length: count }, (_, index) => {
    let templateIndex = intBetween(0, FINDING_TEMPLATES.length - 1);
    while (used.has(templateIndex) && used.size < FINDING_TEMPLATES.length) {
      templateIndex = (templateIndex + 1) % FINDING_TEMPLATES.length;
    }
    used.add(templateIndex);
    const template = FINDING_TEMPLATES[templateIndex];
    const startLine = intBetween(12, 240);
    const roll = random();
    // Older reviews are more likely to have received feedback.
    const feedback: Feedback =
      ageDays < 2 ? "none" : roll < 0.55 ? "useful" : roll < 0.68 ? "false_positive" : "none";
    return {
      id: `${reviewId}_f${index + 1}`,
      ...template,
      startLine,
      endLine: startLine + intBetween(0, 8),
      confidence: Math.round(between(0.62, 0.98) * 100) / 100,
      feedback,
      githubCommentId: 2_100_000_000 + intBetween(0, 99_999_999),
    };
  });
}

const DAY_MS = 86_400_000;

function buildReviews(): ReviewDetailDTO[] {
  const now = Date.now();
  const enabledRepos = repos.filter((repo) => repo.enabled || random() < 0.3);
  const reviews: ReviewDetailDTO[] = [];
  const total = 64;

  for (let i = 0; i < total; i++) {
    // Skew towards recent days so the chart trends upward.
    const ageDays = Math.floor(Math.pow(random(), 1.4) * 30);
    const createdAt = new Date(now - ageDays * DAY_MS - intBetween(0, DAY_MS / 1000) * 1000);
    const repo = pick(enabledRepos);
    const id = `rev_${String(total - i).padStart(4, "0")}`;
    const status: ReviewStatus =
      i === 0 ? "running" : i === 1 ? "queued" : random() < 0.05 ? "failed" : "done";
    const model = random() < 0.85 ? MODELS.sonnet : MODELS.haiku;
    const findingsCount = status === "done" ? (random() < 0.2 ? 0 : intBetween(1, 5)) : 0;
    const findings = buildFindings(id, findingsCount, ageDays);
    const inputTokens = intBetween(6_000, 48_000);
    const outputTokens = intBetween(400, 3_200);
    const costPerMTokIn = model === MODELS.sonnet ? 3 : 1;
    const costPerMTokOut = model === MODELS.sonnet ? 15 : 5;
    const costUsd =
      status === "done" || status === "failed"
        ? Math.round(((inputTokens * costPerMTokIn + outputTokens * costPerMTokOut) / 1_000_000) * 10_000) / 10_000
        : 0;

    reviews.push({
      id,
      repoFullName: repo.fullName,
      prNumber: intBetween(120, 1480),
      prTitle: pick(PR_TITLES),
      headSha: hex(40),
      status,
      model,
      findingsCount,
      costUsd,
      latencyMs: status === "done" ? intBetween(9_000, 58_000) : 0,
      createdAt: createdAt.toISOString(),
      findings,
    });
  }

  // Running/queued reviews are always the newest.
  reviews[0].createdAt = new Date(now - 45_000).toISOString();
  reviews[1].createdAt = new Date(now - 12_000).toISOString();
  return reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const reviews: ReviewDetailDTO[] = buildReviews();

for (const repo of repos) {
  repo.reviewsCount = reviews.filter((review) => review.repoFullName === repo.fullName).length;
}

/* ---------- benchmark runs ---------- */
type RunSeed = Omit<BenchRunDTO, "id" | "createdAt" | "datasetVersion"> & { daysAgo: number; datasetVersion?: string };

const RUN_SEEDS: RunSeed[] = [
  { daysAgo: 41, datasetVersion: "v0.9", model: MODELS.haiku, selfCheck: false, recall: 0.38, precision: 0.41, fpPerCleanPr: 1.9, avgCostUsd: 0.011, p50LatencyMs: 8_400 },
  { daysAgo: 38, datasetVersion: "v0.9", model: MODELS.sonnet, selfCheck: false, recall: 0.52, precision: 0.47, fpPerCleanPr: 1.6, avgCostUsd: 0.046, p50LatencyMs: 17_900 },
  { daysAgo: 30, model: MODELS.haiku, selfCheck: false, recall: 0.41, precision: 0.44, fpPerCleanPr: 1.7, avgCostUsd: 0.012, p50LatencyMs: 8_100 },
  { daysAgo: 29, model: MODELS.haiku, selfCheck: true, recall: 0.39, precision: 0.63, fpPerCleanPr: 0.8, avgCostUsd: 0.015, p50LatencyMs: 10_600 },
  { daysAgo: 22, model: MODELS.sonnet, selfCheck: false, recall: 0.58, precision: 0.52, fpPerCleanPr: 1.4, avgCostUsd: 0.048, p50LatencyMs: 18_200 },
  { daysAgo: 21, model: MODELS.sonnet, selfCheck: true, recall: 0.56, precision: 0.71, fpPerCleanPr: 0.6, avgCostUsd: 0.054, p50LatencyMs: 21_700 },
  { daysAgo: 12, model: MODELS.sonnet, selfCheck: true, recall: 0.61, precision: 0.74, fpPerCleanPr: 0.5, avgCostUsd: 0.052, p50LatencyMs: 20_900 },
  { daysAgo: 4, model: MODELS.haiku, selfCheck: true, recall: 0.44, precision: 0.66, fpPerCleanPr: 0.7, avgCostUsd: 0.014, p50LatencyMs: 9_800 },
  { daysAgo: 2, model: MODELS.sonnet, selfCheck: true, recall: 0.64, precision: 0.78, fpPerCleanPr: 0.4, avgCostUsd: 0.051, p50LatencyMs: 20_400 },
];

export const benchRuns: BenchRunDTO[] = RUN_SEEDS.map(({ daysAgo, datasetVersion = "v1", ...run }, index) => ({
  id: `run_${String(index + 1).padStart(3, "0")}`,
  datasetVersion,
  createdAt: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
  ...run,
})).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/* ---------- benchmark cases (per-run detail) ---------- */
type CaseSeed = { caseId: string; kind: BenchCaseDTO["kind"]; repo: string; title: string };

const BUGGY_CASES: Omit<CaseSeed, "kind">[] = [
  { caseId: "express-5521", repo: "expressjs/express", title: "Route params decoded twice for encoded slashes" },
  { caseId: "fastify-4410", repo: "fastify/fastify", title: "Reply hooks skipped when payload is a stream" },
  { caseId: "zod-3108", repo: "colinhacks/zod", title: "Discriminated union loses refinement errors" },
  { caseId: "prisma-21877", repo: "prisma/prisma", title: "Transaction timeout ignored in interactive mode" },
  { caseId: "next-61204", repo: "vercel/next.js", title: "Middleware rewrites drop query string" },
  { caseId: "axios-6012", repo: "axios/axios", title: "Abort signal listener leaks on retry" },
  { caseId: "date-fns-3661", repo: "date-fns/date-fns", title: "Off-by-one in differenceInBusinessDays across DST" },
  { caseId: "bullmq-2390", repo: "taskforcesh/bullmq", title: "Stalled job counter not reset after retry" },
  { caseId: "trpc-5280", repo: "trpc/trpc", title: "Batch link swallows non-JSON error bodies" },
  { caseId: "lodash-5843", repo: "lodash/lodash", title: "merge mutates source when value is a typed array" },
  { caseId: "pino-1907", repo: "pinojs/pino", title: "Redaction misses keys inside arrays" },
  { caseId: "undici-2711", repo: "nodejs/undici", title: "Keep-alive socket reused after server close" },
  { caseId: "react-query-7102", repo: "TanStack/query", title: "Optimistic update not rolled back on cancel" },
  { caseId: "drizzle-2260", repo: "drizzle-team/drizzle-orm", title: "SQL injection via unescaped identifier in orderBy" },
  { caseId: "hono-3004", repo: "honojs/hono", title: "CORS preflight returns wildcard with credentials" },
  { caseId: "vite-17221", repo: "vitejs/vite", title: "Path traversal in dev server fs.allow check" },
  { caseId: "jose-688", repo: "panva/jose", title: "JWT exp compared in milliseconds instead of seconds" },
  { caseId: "ioredis-1890", repo: "redis/ioredis", title: "Pipeline result order wrong after reconnect" },
  { caseId: "sharp-4120", repo: "lovell/sharp", title: "Integer overflow on very large resize dimensions" },
  { caseId: "octokit-512", repo: "octokit/octokit.js", title: "Pagination stops early when Link header is lowercased" },
];

const CLEAN_CASES: Omit<CaseSeed, "kind">[] = [
  { caseId: "clean-express-5530", repo: "expressjs/express", title: "Docs: clarify router.param ordering" },
  { caseId: "clean-zod-3120", repo: "colinhacks/zod", title: "Refactor: extract error map helpers" },
  { caseId: "clean-next-61250", repo: "vercel/next.js", title: "Chore: bump turbopack test fixtures" },
  { caseId: "clean-prisma-21900", repo: "prisma/prisma", title: "Perf: cache datamodel lookups" },
  { caseId: "clean-vite-17240", repo: "vitejs/vite", title: "Types: tighten plugin hook signatures" },
  { caseId: "clean-pino-1915", repo: "pinojs/pino", title: "Test: add transport worker coverage" },
  { caseId: "clean-hono-3010", repo: "honojs/hono", title: "Feat: add timing middleware option" },
  { caseId: "clean-axios-6020", repo: "axios/axios", title: "Refactor: modernise build scripts" },
];

const CASE_SEEDS: CaseSeed[] = [
  ...BUGGY_CASES.map((seed) => ({ ...seed, kind: "buggy" as const })),
  ...CLEAN_CASES.map((seed) => ({ ...seed, kind: "clean" as const })),
];

const MISS_NOTES = [
  "Bug spans files outside the retrieved context",
  "Flagged the right function but the wrong line",
  "Filtered out by the confidence threshold",
];

function buildRunDetail(run: BenchRunDTO, runIndex: number): BenchRunDetailDTO {
  const rng = createRandom(9_001 + runIndex);
  const cases: BenchCaseDTO[] = CASE_SEEDS.map((seed, index) => {
    const buggy = seed.kind === "buggy";
    const hit = buggy && rng() < run.recall;
    const falsePositives = buggy
      ? Math.round(rng() * (1 - run.precision) * 2)
      : Math.max(0, Math.round(run.fpPerCleanPr + (rng() - 0.5) * 2));
    return {
      id: `${run.id}_case_${String(index + 1).padStart(2, "0")}`,
      ...seed,
      hit,
      findingsCount: (hit ? 1 : 0) + falsePositives,
      falsePositives,
      costUsd: Math.round(run.avgCostUsd * (0.6 + rng() * 0.8) * 10_000) / 10_000,
      latencyMs: Math.round(run.p50LatencyMs * (0.6 + rng() * 0.9)),
      notes: buggy && !hit ? MISS_NOTES[Math.floor(rng() * MISS_NOTES.length)] : null,
    };
  });
  const latencies = cases.map((benchCase) => benchCase.latencyMs).sort((a, b) => a - b);
  return {
    ...run,
    avgLatencyMs: Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length),
    p95LatencyMs: latencies[Math.floor(latencies.length * 0.95) - 1] ?? latencies.at(-1) ?? 0,
    config: {
      model: run.model,
      selfCheck: run.selfCheck,
      confidenceThreshold: 0.7,
      maxFindingsPerPr: 8,
      datasetVersion: run.datasetVersion,
    },
    cases,
  };
}

export function getBenchRunDetail(id: string): BenchRunDetailDTO | undefined {
  const index = benchRuns.findIndex((run) => run.id === id);
  return index === -1 ? undefined : buildRunDetail(benchRuns[index], index);
}
