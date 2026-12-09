import { Worker } from "bullmq";
import { env, requireEnv } from "./env.js";
import { prisma } from "./db.js";
import { logger } from "./logger.js";
import { createGithubApp } from "./lib/github.js";
import { processReviewJob } from "./jobs/process-review.js";
import { REVIEW_JOB_OPTIONS, REVIEW_QUEUE, redisConnection, type ReviewJobData } from "./queue.js";

const app = createGithubApp(requireEnv("GITHUB_APP_ID"), requireEnv("GITHUB_PRIVATE_KEY"));
const anthropicApiKey = requireEnv("ANTHROPIC_API_KEY");

const worker = new Worker<ReviewJobData>(
  REVIEW_QUEUE,
  async (job) =>
    processReviewJob(
      job.data,
      {
        prisma,
        logger: logger.child({ jobId: job.id }),
        getOctokit: (installationId) => app.getInstallationOctokit(installationId),
        model: env.REVIEW_MODEL,
        selfCheck: env.REVIEW_SELF_CHECK,
        selfCheckModel: env.SELF_CHECK_MODEL,
        anthropicApiKey,
      },
      { attempt: job.attemptsMade + 1, maxAttempts: job.opts.attempts ?? REVIEW_JOB_OPTIONS.attempts ?? 1 },
    ),
  {
    connection: redisConnection(env.REDIS_URL, { worker: true }),
    concurrency: env.WORKER_CONCURRENCY,
    // Protect the Anthropic and GitHub quotas: at most 30 reviews started per minute.
    limiter: { max: 30, duration: 60_000 },
  },
);

worker.on("ready", () => logger.info({ queue: REVIEW_QUEUE, concurrency: env.WORKER_CONCURRENCY }, "review worker ready"));
worker.on("completed", (job, result) => logger.info({ jobId: job.id, result }, "job completed"));
worker.on("failed", (job, err) =>
  logger.error({ jobId: job?.id, attemptsMade: job?.attemptsMade, err: err.message }, "job failed"),
);
worker.on("error", (err) => logger.error({ err: err.message }, "worker error"));

async function shutdown(signal: string) {
  logger.info({ signal }, "worker shutting down");
  await worker.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
