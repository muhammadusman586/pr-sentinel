# PR Sentinel — Build Plan (4 weeks, part-time ~10–12 h/week)

## Week 1 — Foundation and engine
- [x] Monorepo (pnpm), docs, docker-compose (Postgres + Redis)
- [ ] `packages/shared`: Zod schemas (Finding, ReviewResult, API DTOs)
- [ ] `packages/review-core`: diff parser, context builder, review prompt, Claude call, filter, cost tracking
- [ ] `apps/api`: Express skeleton, health route, Prisma schema, REST routes with seeded data
- [ ] `apps/web`: Next.js + shadcn + shadcn studio theme; landing page + dashboard shell on mock data
- [ ] CLI: `pnpm review --diff file.patch` → prints findings (first demo)

**Done when:** you can run the review engine on a local .patch and see sensible findings.

## Week 2 — GitHub App, end to end
- [ ] Register the GitHub App (permissions: pull requests R/W, contents R; events: pull_request, issue_comment)
- [ ] Webhook verification → BullMQ → worker → post a review with inline comments and suggestion blocks
- [ ] Idempotency, retries, rate-limit handling, ignore-paths settings
- [ ] Store reviews and findings; web pages for reviews and repos on real data
- [ ] 👍/👎 feedback from the dashboard (and later from GitHub reactions)

**Done when:** opening a PR on a test repo gets an AI review within 60 seconds.

## Week 3 — Benchmark (the differentiator)
- [ ] Dataset miner script (GitHub API: fix commits, 1–3 files, <80 lines) → reverse the fix → cases
- [ ] Check 100 buggy + 50 clean cases by hand → `dataset/v1`
- [ ] Runner (concurrency, caching, resume) + scorer (line overlap + LLM judge)
- [ ] Ablations: Sonnet vs Haiku, self-check on/off, context size
- [ ] `/benchmark` page + `RESULTS.md` with tables and charts

**Done when:** you have a results table you would put in a README.

## Week 4 — Polish, MCP, launch
- [ ] `apps/mcp`: MCP server with `review_diff`, `get_review`, `list_findings`
- [ ] Deploy (Vercel + Railway/Fly + Neon + Upstash); GitHub Actions CI
- [ ] README: GIF demo, architecture diagram, benchmark table, "what it misses" section
- [ ] 2-minute demo video; LinkedIn post + carousel (Carousel Designer bot); dev.to write-up

## Team (who does what)
| Role | Owner | Scope |
|---|---|---|
| Team lead | Dumpling | Architecture, task breakdown, review, integration |
| Backend engineer | Sub-agent | apps/api, packages/shared, packages/review-core |
| Frontend engineer | Sub-agent | apps/web (Next.js + shadcn studio) |
| Bench engineer | Sub-agent (week 3) | packages/bench |
| You (Muhammad) | Owner | GitHub App registration, API keys, dataset checks, the launch post |

## What you need to provide
1. `ANTHROPIC_API_KEY` (put it in `apps/api/.env`; never commit it)
2. A GitHub App registration (week 2; Dumpling will walk you through it)
3. Docker Desktop running (for Postgres + Redis)
