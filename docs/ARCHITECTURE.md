# PR Sentinel — Architecture

An AI pull-request reviewer, shipped as a GitHub App, that comes with a public benchmark on how well it catches real bugs.

> Pitch: "I built an AI code reviewer and tested it on 100 real bugs from open-source repos. Here's what it caught, what it missed, and what each review cost."

---

## 1. System overview

```
                 ┌────────────────────────── GitHub ──────────────────────────┐
                 │  PR opened / synchronize      ◄── review comments posted   │
                 └──────────────┬───────────────────────────▲─────────────────┘
                                │ webhook (HMAC-signed)     │ Octokit (installation token)
                                ▼                           │
┌──────────────┐   REST    ┌────────────────────────────────┴───┐
│  apps/web    │ ────────► │  apps/api  (Express + TypeScript)  │
│  Next.js 15  │ ◄──────── │  • /webhooks/github  (verify sig)  │
│  shadcn/ui   │   JSON    │  • /api/* (dashboard REST)          │
│  + shadcn    │           │  • enqueue job ──► Redis (BullMQ)   │
│    studio    │           └───────────────┬────────────────────┘
└──────────────┘                           │
                                           ▼
                           ┌────────────────────────────────────┐
                           │  worker (same codebase, own proc)  │
                           │  uses packages/review-core         │
                           │   1. fetch diff + file contexts     │
                           │   2. chunk per file / hunk          │
                           │   3. LLM review (structured JSON)   │
                           │   4. filter: confidence, dedupe     │
                           │   5. post review to GitHub          │
                           └───────┬───────────────────┬────────┘
                                   │                   │
                                   ▼                   ▼
                          ┌──────────────┐     ┌──────────────┐
                          │  PostgreSQL  │     │  Claude API  │
                          │  (Prisma)    │     │  (Anthropic) │
                          └──────────────┘     └──────────────┘

  packages/bench  ── runs review-core offline against a dataset of real
                     bug-fix commits ── writes results/*.json + RESULTS.md
  apps/mcp (wk 4) ── MCP server that exposes `review_diff` and `get_findings`
```

## 2. Monorepo layout (pnpm workspaces)

```
pr-sentinel/
├─ apps/
│  ├─ api/            Express + TS: webhooks, REST API, BullMQ worker
│  ├─ web/            Next.js (App Router) + Tailwind + shadcn/ui + shadcn studio blocks
│  └─ mcp/            (week 4) MCP server wrapping review-core
├─ packages/
│  ├─ shared/         Zod schemas + TS types shared by api, web, and bench
│  ├─ review-core/    The engine: diff parsing, context building, prompts, LLM calls, filtering
│  └─ bench/          Dataset builder + eval runner + scorer
├─ docs/              ARCHITECTURE.md, PLAN.md, BENCHMARK.md
└─ docker-compose.yml Postgres + Redis for local development
```

`review-core` is kept free of Express and GitHub code, so the **same engine** runs for the live app, the benchmark, and the MCP server. That is the key design choice.

## 3. Review pipeline (review-core)

| Step | What it does | Notes |
|---|---|---|
| 1. Parse diff | Unified diff → files → hunks with line numbers | `parse-diff`; skip lockfiles, generated files, binaries |
| 2. Build context | For each changed file: the full new file (capped), plus the old version of changed hunks | Later: pull in definitions of called symbols (tree-sitter) |
| 3. Review | One LLM call per file (run in parallel, capped concurrency) | Claude `claude-sonnet-5-5`; tool use / JSON schema output |
| 4. Self-check | A second, cheaper pass asks: "Is this finding real? Quote the line." | Removes most false positives. Measure with and without this pass |
| 5. Filter | Drop findings below the confidence threshold, dedupe, cap at N per PR | Thresholds are tuned with the benchmark |
| 6. Output | `Finding[]` + usage (tokens, cost, latency) | Same shape for the app, bench, and MCP |

### Finding schema (packages/shared)

```ts
Finding {
  id: string
  file: string
  startLine: number
  endLine: number
  severity: "critical" | "high" | "medium" | "low"
  category: "bug" | "security" | "performance" | "concurrency" | "error-handling" | "style"
  title: string
  explanation: string
  suggestion?: string        // posted as a GitHub ```suggestion block
  confidence: number         // 0..1
}
ReviewResult { findings: Finding[]; usage: { inputTokens; outputTokens; costUsd; latencyMs }; model: string }
```

## 4. Backend (apps/api)

- **Express + TypeScript**, Zod for validation, pino for logs.
- **GitHub App** via `@octokit/app` and `@octokit/webhooks`. Events: `pull_request.opened`, `pull_request.synchronize`, `pull_request.reopened`, plus `issue_comment` for `/sentinel review`.
- **Queue:** BullMQ on Redis. The webhook handler only verifies the signature and enqueues, so it answers GitHub in under 1 second. The worker runs as a separate process (`pnpm --filter api worker`).
- **DB:** PostgreSQL + Prisma.

### Data model

```
Installation (id, githubInstallationId, accountLogin, createdAt)
Repository   (id, installationId, fullName, enabled, settings JSON)
Review       (id, repoId, prNumber, headSha, status[queued|running|done|failed],
              model, inputTokens, outputTokens, costUsd, latencyMs, createdAt)
Finding      (id, reviewId, file, startLine, endLine, severity, category, title,
              explanation, suggestion, confidence, githubCommentId,
              feedback[none|useful|false_positive])
BenchRun     (id, datasetVersion, config JSON, recall, precision, fpPerPr,
              avgCostUsd, avgLatencyMs, createdAt)
```

### REST API (consumed by web)

```
GET  /api/health
GET  /api/stats                      overview cards (reviews, findings, cost, FP rate)
GET  /api/repos                      list + enabled flag
PATCH /api/repos/:id                 enable/disable, settings (threshold, ignore paths)
GET  /api/reviews?repo=&status=      paginated list
GET  /api/reviews/:id                review + findings
POST /api/findings/:id/feedback      { feedback: "useful" | "false_positive" }
GET  /api/bench/runs                 benchmark history
GET  /api/bench/runs/:id             per-case results
POST /webhooks/github                GitHub webhook
```

Auth (v1): GitHub OAuth through NextAuth on the web, with the api checking a shared JWT. In week 1 this is a single-user admin token.

## 5. Frontend (apps/web)

Next.js 15 App Router, Tailwind, **shadcn/ui** with **shadcn studio** blocks and themes (https://shadcnstudio.com), TanStack Query, Recharts (through shadcn charts).

| Route | Content |
|---|---|
| `/` | Landing page: hero, "how it works", benchmark headline numbers, install button (shadcn studio hero/feature/stats blocks) |
| `/dashboard` | Stat cards, reviews-over-time chart, recent reviews table |
| `/reviews/[id]` | PR header, findings list with severity badges, diff snippet, 👍/👎 feedback |
| `/repos` | Repo table with enable toggles; settings sheet (threshold, ignore globs) |
| `/benchmark` | Public results: recall/precision/cost charts, run history, per-case table with a filter for missed bugs |
| `/settings` | API key status, model choice, GitHub App install link |

## 6. Benchmark (packages/bench) — the part that makes this project stand out

**Dataset build:**
1. Pick 10–15 well-known TS/JS/Python repos.
2. Mine commits whose message or linked issue says *fix/bug* and that touch 1–3 files, under 80 changed lines.
3. **Reverse the fix**, so the "PR" introduces the bug. The ground truth is the lines the fix changed.
4. Add an equal number of **clean PRs** (refactors and features with no known bug) to measure false positives.
5. Check each case by hand → `dataset/v1/*.json` (target: 100 buggy + 50 clean).

**Scoring:**
- **Hit** = a finding whose range overlaps the ground-truth lines (±3) **and** that an LLM judge says describes the same bug (spot-check the judge by hand).
- Metrics: **recall** (bugs caught), **precision**, **false positives per clean PR**, **avg cost per review**, **p50/p95 latency**.
- Ablations: model (Sonnet vs Haiku), with or without the self-check pass, context size. These become the charts in the README and the LinkedIn post.

## 7. Tech choices

| Area | Choice | Why |
|---|---|---|
| Package manager | pnpm workspaces | One repo, shared types |
| LLM | Anthropic SDK, `claude-sonnet-5-5` (review), `claude-haiku-5-5` (self-check, judge) | Quality/cost split that the benchmark can measure |
| Queue | BullMQ + Redis | Retries, backoff, concurrency limits |
| DB | Postgres + Prisma | Type-safe and quick to iterate |
| Validation | Zod (shared) | One schema for the API, LLM output, and the web |
| Tests | Vitest + supertest | Fast, TS-native |
| Deploy | api + worker on Railway/Fly, web on Vercel, Neon Postgres, Upstash Redis | Free or cheap tiers |
| CI | GitHub Actions: lint, typecheck, test; a nightly small benchmark | Shows engineering discipline |

## 8. Reliability and safety

- Webhook HMAC verification; idempotency key = `repo#pr#headSha` (no double reviews).
- BullMQ retries with exponential backoff; GitHub 403/429 rate-limit handling.
- Token budget per PR (skip or summarize huge diffs; never send `.env`-looking files).
- Prompt-injection hardening: code is wrapped as data, and comments in the diff are never treated as instructions.
- Cost guard: a monthly USD cap per installation.
