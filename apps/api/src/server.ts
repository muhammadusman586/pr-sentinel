import { env } from "./env.js";
import { createApp } from "./app.js";
import { prisma } from "./db.js";
import { logger } from "./logger.js";
import { createReviewQueue } from "./queue.js";

const { queue, enqueue } = createReviewQueue(env.REDIS_URL);
queue.on("error", (err) => logger.warn({ err: err.message }, "redis queue error"));

const app = createApp({
  prisma,
  logger,
  enqueueReview: enqueue,
  corsOrigins: env.CORS_ORIGINS,
  webhookSecret: env.GITHUB_WEBHOOK_SECRET,
  adminToken: env.ADMIN_TOKEN,
});

if (!env.GITHUB_WEBHOOK_SECRET) logger.warn("GITHUB_WEBHOOK_SECRET is not set: /webhooks/github will return 503");

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, `PR Sentinel API listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  logger.info({ signal }, "shutting down");
  server.close();
  await Promise.allSettled([queue.close(), prisma.$disconnect()]);
  process.exit(0);
}
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
