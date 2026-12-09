/**
 * Demo data for the dashboard: 4 repos, ~30 reviews over the last 14 days with findings
 * (mixed severities and feedback) and 4 benchmark runs with per-case results.
 * Deterministic (seeded PRNG), and idempotent: it wipes the tables first.
 *
 *   pnpm --filter api db:seed
 */
import { PrismaClient, type Feedback, type ReviewStatus, type Severity } from "@prisma/client";
import type { Category } from "@pr-sentinel/shared";
import { costUsd } from "@pr-sentinel/review-core";
import { categoryToDb } from "../src/lib/mappers.js";

process.env.DATABASE_URL ??= "postgresql://sentinel:sentinel@localhost:5432/sentinel";
const prisma = new PrismaClient();

/* ---------- deterministic randomness ---------- */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261209);
const int = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const sha = () => Array.from({ length: 40 }, () => "0123456789abcdef"[int(0, 15)]).join("");
const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

/* ---------- fixtures ---------- */
const REPOS = [
  { fullName: "acme-labs/payments-api", enabled: true, settings: { confidenceThreshold: 0.6, ignorePaths: ["docs/**"] } },
  { fullName: "acme-labs/storefront-web", enabled: true, settings: { confidenceThreshold: 0.7, ignorePaths: ["**/*.stories.tsx", "public/**"] } },
  { fullName: "acme-labs/data-pipeline", enabled: true, settings: { confidenceThreshold: 0.55, ignorePaths: [] } },
  { fullName: "acme-labs/infra-scripts", enabled: false, settings: { confidenceThreshold: 0.6, ignorePaths: ["terraform/.terraform/**"] } },
] as const;

const PR_TITLES: Record<string, string[]> = {
  "acme-labs/payments-api": [
    "Add idempotency keys to POST /charges",
    "Retry Stripe webhooks with exponential backoff",
    "Refactor refund service into smaller modules",
    "Support partial captures for card payments",
    "Migrate ledger queries to Prisma transactions",
    "Add currency conversion cache",
    "Validate webhook payloads with Zod",
    "Fix rounding in multi-currency invoices",
  ],
  "acme-labs/storefront-web": [
    "Checkout: persist cart across sessions",
    "Add product search with debounced input",
    "Lazy-load product images below the fold",
    "Move auth to server actions",
    "Add wishlist page",
    "Apply discount codes at checkout",
    "Paginate order history",
  ],
  "acme-labs/data-pipeline": [
    "Parallelise S3 ingestion workers",
    "Add schema drift detection for events table",
    "Deduplicate click events by session",
    "Backfill job for March orders",
    "Switch CSV parser to streaming mode",
  ],
  "acme-labs/infra-scripts": ["Rotate database credentials script", "Add staging teardown job"],
};

interface FindingTemplate {
  file: string;
  severity: Severity;
  category: Category;
  title: string;
  explanation: string;
  suggestion?: string;
  span?: number;
}

const FINDINGS: Record<string, FindingTemplate[]> = {
  "acme-labs/payments-api": [
    {
      file: "src/charges/create-charge.ts",
      severity: "critical",
      category: "concurrency",
      title: "Idempotency check and insert are not atomic",
      explanation:
        "Two concurrent requests with the same idempotency key can both pass the findFirst check before either inserts, creating duplicate charges. Use a unique constraint and handle the conflict, or wrap both in a serializable transaction.",
      span: 6,
    },
    {
      file: "src/refunds/refund.service.ts",
      severity: "high",
      category: "bug",
      title: "Refund amount compared in different units",
      explanation: "`amount` is in cents but `charge.amountCaptured` is converted to dollars a few lines above, so refunds over $1 are always rejected.",
      suggestion: "  if (amount > charge.amountCapturedCents) {",
    },
    {
      file: "src/webhooks/stripe.ts",
      severity: "high",
      category: "security",
      title: "Webhook signature verified after JSON parsing",
      explanation: "express.json() runs before the Stripe signature check, so the raw body is gone and constructEvent always uses the re-serialised payload. Signatures will fail or be bypassed by the fallback branch.",
      span: 3,
    },
    {
      file: "src/ledger/post-entry.ts",
      severity: "medium",
      category: "error-handling",
      title: "Promise rejection swallowed in ledger write",
      explanation: "The `.catch(() => {})` hides failed ledger writes, so balances drift silently. At minimum log and rethrow so the job is retried.",
      suggestion: "  await ledger.write(entry);",
    },
    {
      file: "src/fx/convert.ts",
      severity: "medium",
      category: "bug",
      title: "Floating point used for money conversion",
      explanation: "Multiplying cents by a float rate and truncating with `| 0` loses up to a cent per line item; use Math.round or a decimal library.",
      suggestion: "  return Math.round(amountCents * rate);",
    },
    {
      file: "src/charges/list.ts",
      severity: "low",
      category: "performance",
      title: "N+1 query when loading customers for charges",
      explanation: "customer.findUnique is called inside the loop for every charge; include the relation in the original query.",
      span: 4,
    },
  ],
  "acme-labs/storefront-web": [
    {
      file: "app/checkout/actions.ts",
      severity: "critical",
      category: "security",
      title: "Discount percentage trusted from the client",
      explanation: "The server action applies `formData.get('discount')` directly. A user can submit 100 and check out for free; look the code up server-side instead.",
      span: 3,
    },
    {
      file: "components/search/SearchBox.tsx",
      severity: "medium",
      category: "bug",
      title: "Debounce timer recreated on every render",
      explanation: "`debounce` is called in the component body, so each render creates a new timer and older requests still fire. Wrap it in useMemo or useRef.",
      suggestion: "  const debounced = useMemo(() => debounce(search, 300), [search]);",
    },
    {
      file: "lib/cart/storage.ts",
      severity: "high",
      category: "bug",
      title: "localStorage accessed during server render",
      explanation: "This module reads window.localStorage at import time, which throws on the server and breaks SSR for every page that imports the cart.",
      span: 2,
    },
    {
      file: "app/orders/page.tsx",
      severity: "low",
      category: "performance",
      title: "Order history fetched without a page size",
      explanation: "The query has no take/limit; customers with thousands of orders will load all of them on every visit.",
    },
    {
      file: "components/product/ProductImage.tsx",
      severity: "low",
      category: "style",
      title: "Missing alt text on product image",
      explanation: "Screen readers announce the file name. Use the product title as alt text.",
      suggestion: '      <Image src={src} alt={product.title} fill sizes="(max-width: 768px) 100vw, 33vw" />',
    },
  ],
  "acme-labs/data-pipeline": [
    {
      file: "pipeline/ingest/s3_worker.py",
      severity: "high",
      category: "concurrency",
      title: "Shared boto3 client used across threads",
      explanation: "boto3 sessions are not thread-safe; the ThreadPoolExecutor workers share one session, which causes intermittent credential errors under load. Create a client per thread.",
      span: 3,
    },
    {
      file: "pipeline/dedupe/clicks.py",
      severity: "medium",
      category: "bug",
      title: "Off-by-one in session window boundary",
      explanation: "`<` excludes events exactly at the window end, so clicks at the 30-minute mark start a new session and are counted twice.",
      suggestion: "    if event.ts - session.start <= WINDOW:",
    },
    {
      file: "pipeline/backfill/orders.py",
      severity: "critical",
      category: "bug",
      title: "Backfill deletes rows outside the target month",
      explanation: "The DELETE uses `created_at >= start` without an upper bound, so re-running the March backfill wipes April onward.",
      suggestion: '    cur.execute("DELETE FROM orders WHERE created_at >= %s AND created_at < %s", (start, end))',
    },
    {
      file: "pipeline/parsers/csv_stream.py",
      severity: "medium",
      category: "error-handling",
      title: "File handle not closed on parse error",
      explanation: "An exception in the row loop leaks the open file; use a `with` block.",
      span: 2,
    },
  ],
  "acme-labs/infra-scripts": [
    {
      file: "scripts/rotate-db-creds.sh",
      severity: "high",
      category: "security",
      title: "New password echoed to CI logs",
      explanation: "`set -x` is enabled while the password is generated, so the secret is printed in the job log.",
    },
  ],
};

const FEEDBACK_WEIGHTS: Array<[Feedback, number]> = [
  ["none", 0.4],
  ["useful", 0.45],
  ["false_positive", 0.15],
];
function pickFeedback(): Feedback {
  let r = rand();
  for (const [f, w] of FEEDBACK_WEIGHTS) {
    if ((r -= w) <= 0) return f;
  }
  return "none";
}

/* ---------- seed ---------- */
async function main() {
  await prisma.$transaction([
    prisma.benchCase.deleteMany(),
    prisma.benchRun.deleteMany(),
    prisma.finding.deleteMany(),
    prisma.review.deleteMany(),
    prisma.repository.deleteMany(),
    prisma.installation.deleteMany(),
  ]);

  const installation = await prisma.installation.create({
    data: { githubInstallationId: 51_234_567, accountLogin: "acme-labs", createdAt: daysAgo(30) },
  });

  const repos = [];
  for (const r of REPOS) {
    repos.push(await prisma.repository.create({ data: { ...r, settings: { ...r.settings, ignorePaths: [...r.settings.ignorePaths] }, installationId: installation.id, createdAt: daysAgo(28) } }));
  }

  // Weighted toward active repos; the disabled repo only has older reviews.
  const repoWeights = [0.4, 0.33, 0.22, 0.05];
  const prCounters = new Map<string, number>(repos.map((r, i) => [r.id, 100 + i * 37]));
  const TOTAL_REVIEWS = 30;
  let findingsCount = 0;

  for (let i = 0; i < TOTAL_REVIEWS; i++) {
    let x = rand();
    let idx = repoWeights.findIndex((w) => (x -= w) <= 0);
    if (idx < 0) idx = 0;
    const repo = repos[idx]!;
    const ageDays = (13.9 * (TOTAL_REVIEWS - 1 - i)) / (TOTAL_REVIEWS - 1) + rand() * 0.4;
    const createdAt = new Date(Date.now() - ageDays * 86_400_000 - int(0, 3600) * 1000);

    const status: ReviewStatus = i === TOTAL_REVIEWS - 1 ? "queued" : i === TOTAL_REVIEWS - 2 ? "running" : [7, 19].includes(i) ? "failed" : "done";
    const model = i % 9 === 4 ? "claude-haiku-5-5" : "claude-sonnet-5-5";
    const inputTokens = status === "done" ? int(6_000, 58_000) : status === "failed" ? int(0, 9_000) : 0;
    const outputTokens = status === "done" ? int(500, 3_200) : status === "failed" ? int(0, 400) : 0;
    const prNumber = prCounters.get(repo.id)! + 1;
    prCounters.set(repo.id, prNumber + int(0, 3));

    const review = await prisma.review.create({
      data: {
        repoId: repo.id,
        prNumber,
        prTitle: pick(PR_TITLES[repo.fullName]!),
        headSha: sha(),
        status,
        model,
        inputTokens,
        outputTokens,
        costUsd: round(costUsd(model, { inputTokens, outputTokens }), 6),
        latencyMs: status === "done" ? int(8_000, 55_000) : status === "failed" ? int(2_000, 20_000) : 0,
        error: status === "failed" ? pick(["Anthropic API overloaded (529) after 4 attempts", "GitHub API 403: resource not accessible by integration"]) : null,
        githubReviewId: status === "done" ? BigInt(2_400_000_000 + i * 1_311) : null,
        createdAt,
      },
    });

    if (status !== "done") continue;
    const templates = [...FINDINGS[repo.fullName]!].sort(() => rand() - 0.5);
    const n = Math.min(templates.length, pick([0, 1, 1, 2, 2, 3, 3, 4, 5]));
    for (const t of templates.slice(0, n)) {
      const startLine = int(12, 240);
      const endLine = startLine + (t.span ?? (t.suggestion ? 0 : int(0, 2)));
      await prisma.finding.create({
        data: {
          reviewId: review.id,
          file: t.file,
          startLine,
          endLine,
          severity: t.severity,
          category: categoryToDb(t.category),
          title: t.title,
          explanation: t.explanation,
          suggestion: t.suggestion ?? null,
          confidence: round(0.55 + rand() * 0.44, 2),
          githubCommentId: BigInt(1_800_000_000 + findingsCount * 97),
          // Older reviews are more likely to have been rated.
          feedback: ageDays > 2 ? pickFeedback() : rand() < 0.8 ? "none" : pickFeedback(),
          createdAt,
        },
      });
      findingsCount++;
    }
  }

  /* ---------- benchmark runs ---------- */
  const BENCH_REPOS = ["expressjs/express", "axios/axios", "vercel/next.js", "pallets/flask", "psf/requests", "date-fns/date-fns", "lodash/lodash", "fastify/fastify", "prisma/prisma", "tiangolo/fastapi"];
  const BUG_TITLES = [
    "Off-by-one in range header parsing",
    "Missing await on stream close",
    "Timezone offset applied twice",
    "Unescaped user input in redirect URL",
    "Race between cache read and invalidation",
    "Null check removed from config merge",
    "Wrong default for retry count",
    "Error swallowed in JSON body parser",
    "Incorrect comparison in semver check",
    "Path traversal via encoded slashes",
  ];
  const CLEAN_TITLES = ["Refactor router internals", "Rename internal helpers", "Add typed overloads", "Extract validation module", "Improve docs examples"];

  const CONFIGS = [
    { model: "claude-haiku-5-5", selfCheck: false, hitRate: 0.6, fpRate: 0.9, cost: 0.006, latency: 9_000, day: 12 },
    { model: "claude-haiku-5-5", selfCheck: true, hitRate: 0.55, fpRate: 0.4, cost: 0.008, latency: 12_000, day: 9 },
    { model: "claude-sonnet-5-5", selfCheck: false, hitRate: 0.78, fpRate: 0.7, cost: 0.032, latency: 21_000, day: 5 },
    { model: "claude-sonnet-5-5", selfCheck: true, hitRate: 0.74, fpRate: 0.25, cost: 0.036, latency: 26_000, day: 1 },
  ];

  for (const cfg of CONFIGS) {
    const cases = [
      ...Array.from({ length: 20 }, (_, i) => ({ caseId: `bug-${String(i + 1).padStart(3, "0")}`, kind: "buggy" as const, title: BUG_TITLES[i % BUG_TITLES.length]! })),
      ...Array.from({ length: 10 }, (_, i) => ({ caseId: `clean-${String(i + 1).padStart(3, "0")}`, kind: "clean" as const, title: CLEAN_TITLES[i % CLEAN_TITLES.length]! })),
    ].map((c, i) => {
      const hit = c.kind === "buggy" && rand() < cfg.hitRate;
      const falsePositives = rand() < cfg.fpRate ? int(1, 2) : 0;
      return {
        ...c,
        repo: BENCH_REPOS[i % BENCH_REPOS.length]!,
        hit,
        falsePositives,
        findingsCount: (hit ? 1 : 0) + falsePositives,
        costUsd: round(cfg.cost * (0.6 + rand() * 0.8), 5),
        latencyMs: Math.round(cfg.latency * (0.5 + rand())),
        notes: c.kind === "buggy" && !hit ? pick(["Bug requires cross-file context", "Finding on wrong line range", "Judged as different bug", null]) : null,
      };
    });

    const buggy = cases.filter((c) => c.kind === "buggy");
    const clean = cases.filter((c) => c.kind === "clean");
    const hits = buggy.filter((c) => c.hit).length;
    const fps = cases.reduce((s, c) => s + c.falsePositives, 0);
    const latencies = cases.map((c) => c.latencyMs).sort((a, b) => a - b);
    const pct = (p: number) => latencies[Math.min(latencies.length - 1, Math.floor(p * latencies.length))]!;

    await prisma.benchRun.create({
      data: {
        datasetVersion: "v1-preview",
        config: { model: cfg.model, selfCheck: cfg.selfCheck, selfCheckModel: cfg.selfCheck ? "claude-haiku-5-5" : null, contextTokens: 12_000, minConfidence: 0.6 },
        recall: round(hits / buggy.length, 3),
        precision: round(hits / Math.max(1, hits + fps), 3),
        fpPerPr: round(clean.reduce((s, c) => s + c.falsePositives, 0) / clean.length, 2),
        avgCostUsd: round(cases.reduce((s, c) => s + c.costUsd, 0) / cases.length, 5),
        avgLatencyMs: Math.round(latencies.reduce((s, l) => s + l, 0) / latencies.length),
        p50LatencyMs: pct(0.5),
        p95LatencyMs: pct(0.95),
        createdAt: daysAgo(cfg.day),
        cases: { create: cases },
      },
    });
  }

  const counts = await Promise.all([prisma.repository.count(), prisma.review.count(), prisma.finding.count(), prisma.benchRun.count(), prisma.benchCase.count()]);
  console.log(`Seeded ${counts[0]} repos, ${counts[1]} reviews, ${counts[2]} findings, ${counts[3]} bench runs (${counts[4]} cases).`);
}

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 86_400_000);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
