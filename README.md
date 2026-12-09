<div align="center">

<img src="docs/assets/logo.svg" alt="PR Sentinel logo" width="128" height="128" />

# PR Sentinel

AI code review that proves how many bugs it catches.

[![Claude](https://img.shields.io/badge/Claude-D97757?style=for-the-badge&logo=claude&logoColor=white)](https://www.anthropic.com)
[![GitHub Apps](https://img.shields.io/badge/GitHub%20App-181717?style=for-the-badge&logo=github&logoColor=white)](https://docs.github.com/apps)
[![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Redis](https://img.shields.io/badge/Redis-FF4438?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io)

<img src="docs/screenshots/landing.png" alt="PR Sentinel landing page" width="900" />

</div>

---

Most AI code reviewers say they catch bugs, but none of them show you how many. They post a wall of comments, half of them noise, and you can't tell whether the bot is any good or what each review costs.

I built PR Sentinel to answer that properly. It's a GitHub App that reviews every pull request and leaves one-click fixes on the exact lines. A second model double-checks each finding before it's posted. The same engine also runs against a dataset of real bug-fix commits, so its recall, precision and cost per review are measured and published, misses included.

<div align="center">
<img src="docs/screenshots/hero-review.png" alt="A finding on line 16: an off-by-one loop, self-checked by a second model" width="820" />
</div>

## ✨ Features

- 🔧 **One-click fixes**: findings land as inline comments on the exact lines, with a GitHub `suggestion` block you can commit from the PR.
- 🔁 **Self-check pass**: a second, cheaper model re-reads every finding and must quote the line it's about. Findings that can't be backed up are dropped.
- 📊 **A public benchmark**: the engine is replayed against real bug-fix commits, reversed so the PR introduces the bug, plus clean PRs that measure false positives.
- 🔇 **Low noise, measured**: a confidence threshold, de-duplication and a per-PR cap, with 👍 / 👎 feedback on each finding to track the signal rate.
- 💵 **Cost you can see**: tokens, dollars and latency are recorded for every review and shown per repository on the dashboard.
- ⚙️ **Tuned per repository**: turn repos on or off, set the confidence threshold and add ignore globs for generated files.
- 🛡️ **Safe by design**: signed webhooks, no double reviews, secret-looking files never leave the repo, and PR text is treated as data, never as instructions.

## 🧱 Built with

| Product                                                   | What it does here                                                                 |
| --------------------------------------------------------- | --------------------------------------------------------------------------------- |
| [**Claude**](https://www.anthropic.com)                   | Sonnet 5.5 reviews each file; Haiku 5.5 runs the cheaper self-check pass.         |
| [**GitHub Apps**](https://docs.github.com/apps)           | Receives pull request webhooks and posts reviews with an installation token.      |
| [**BullMQ**](https://bullmq.io) + [**Redis**](https://redis.io) | Queues each review job with retries and exponential backoff.                |
| [**PostgreSQL**](https://www.postgresql.org) + [**Prisma**](https://www.prisma.io) | Stores installations, repos, reviews, findings and benchmark runs. |
| [**Next.js**](https://nextjs.org)                         | The landing page and the dashboard.                                               |
| [**shadcn/ui**](https://ui.shadcn.com)                    | Dashboard components, with blocks from shadcn studio.                             |

Plus TypeScript, pnpm workspaces, Express 5, Zod, Octokit, pino, Vitest, React 19, Tailwind CSS 4, TanStack Query, Recharts and Motion.

## 🔍 How it works

```mermaid
flowchart LR
    GH([GitHub PR]) -- signed webhook --> API

    subgraph apps/api
        API[Express API] -- enqueue --> Q[(Redis / BullMQ)]
        Q --> W[Review worker]
    end

    W -- review-core --> CLAUDE[Claude]
    W -- inline comments + suggestions --> GH
    W --> DB[(Postgres)]
    API --> DB

    WEB[Next.js dashboard] -- REST --> API
```

- **A webhook arrives** (`apps/api/src/routes/webhooks.ts`) when a PR is opened, updated or reopened, or when someone comments `/sentinel review`. The signature is checked, drafts are skipped, and the job id is `repo#pr#headSha`, so the same commit is never reviewed twice.
- **The worker** (`apps/api/src/jobs/process-review.ts`) fetches the diff and full-file context from GitHub, then hands them to `review-core`. Failed jobs retry up to 4 times with exponential backoff.
- **The engine** (`packages/review-core`) parses the diff, skips lockfiles, binaries and secret-looking files, and reviews each file in parallel. The self-check pass and the filter (confidence, de-duplication, cap) then trim the list.
- **Posting** (`apps/api/src/lib/github-review.ts`) turns findings into inline comments with `suggestion` blocks. Findings outside the diff go into a collapsed section of the summary.
- **The engine has no Express or GitHub code**, so the same `review-core` runs in the app, in the CLI and in the benchmark.

## 📁 Project layout

```
apps/api/                Express API, GitHub webhooks and the BullMQ review worker
  src/routes/            webhooks, reviews, findings (feedback), repos, stats, bench
  src/jobs/              process-review.ts: one PR from diff to posted review
  prisma/                Schema, migrations and seed data
apps/web/                Next.js 15: landing page and dashboard
  src/app/(marketing)/   Landing page with the animated product tour
  src/app/(app)/         Dashboard, reviews, repositories, benchmark, settings
packages/review-core/    The engine: diff parsing, context, prompts, self-check, filter, CLI
packages/shared/         Zod schemas and types shared by the API and the web app
docs/                    ARCHITECTURE.md, PLAN.md and screenshots
docker-compose.yml       Postgres and Redis for local development
```

## 🚀 Getting started

You need Node.js 20+, pnpm, Docker and an [Anthropic API key](https://console.anthropic.com).

**1. Clone and install**

```bash
git clone https://github.com/muhammadusman586/pr-sentinel.git
cd pr-sentinel
pnpm install
```

**2. Start Postgres and Redis**

```bash
docker compose up -d
```

**3. Create the env files**

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Add your `ANTHROPIC_API_KEY` to `apps/api/.env`. The GitHub App values can stay empty until you register the app.

**4. Set up the database and run**

```bash
pnpm --filter api db:migrate   # create the tables
pnpm --filter api db:seed      # optional: sample data
pnpm dev                       # web on :3000, api on :4000
pnpm --filter api worker       # second terminal: the review worker
```

Open [http://localhost:3000](http://localhost:3000). The dashboard runs on built-in demo data until `NEXT_PUBLIC_USE_MOCKS=false`.

### Review a diff from the terminal

You don't need GitHub to try the engine:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
git diff main | pnpm --filter @pr-sentinel/review-core review --diff - --repo . --self-check
```

<div align="center">
<img src="docs/screenshots/dashboard.png" alt="PR Sentinel dashboard" width="900" />
</div>

## 🛠️ Scripts

| Command                                 | What it does                                |
| --------------------------------------- | ------------------------------------------- |
| `pnpm dev`                              | Start the web app and the API               |
| `pnpm build`                            | Build every package                         |
| `pnpm typecheck`                        | `tsc --noEmit` across the monorepo          |
| `pnpm test`                             | Vitest for the API and the engine           |
| `pnpm --filter api worker`              | Run the review worker                       |
| `pnpm --filter api db:migrate`          | Apply Prisma migrations                     |
| `pnpm --filter api db:reset`            | Reset the database and re-seed it           |
| `pnpm --filter @pr-sentinel/review-core review --help` | Engine CLI options           |

## 🗺️ Status

The engine, API, worker and dashboard are built and tested. Next up:

- [ ] Run benchmark v1 (100 bug cases, 50 clean controls) and publish the results. The numbers on the dashboard are demo data until then.
- [ ] Register the GitHub App and deploy (API and worker on Railway, web on Vercel).
- [ ] An MCP server that exposes `review_diff` to coding agents.
