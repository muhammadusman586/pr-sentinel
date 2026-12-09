import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { PrismaClient } from "@prisma/client";
import type { Logger } from "pino";
import { adminAuth } from "./middleware/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import type { EnqueueReview } from "./queue.js";
import { benchRouter } from "./routes/bench.js";
import { findingsRouter } from "./routes/findings.js";
import { healthRouter } from "./routes/health.js";
import { reposRouter } from "./routes/repos.js";
import { reviewsRouter } from "./routes/reviews.js";
import { statsRouter } from "./routes/stats.js";
import { webhooksRouter } from "./routes/webhooks.js";

export interface AppDeps {
  prisma: PrismaClient;
  logger: Logger;
  enqueueReview: EnqueueReview;
  corsOrigins: string[];
  webhookSecret?: string;
  adminToken?: string;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    pinoHttp({
      logger: deps.logger,
      autoLogging: { ignore: (req) => req.url === "/api/health" },
      serializers: {
        req: (req: { id: unknown; method: string; url: string }) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info"),
    }),
  );

  // Webhooks need the raw body for HMAC verification, so they are mounted before the JSON parser.
  app.use("/webhooks", webhooksRouter({ secret: deps.webhookSecret, enqueue: deps.enqueueReview, logger: deps.logger }));

  const api = express.Router();
  api.use(cors({ origin: deps.corsOrigins, methods: ["GET", "POST", "PATCH", "OPTIONS"], maxAge: 600 }));
  api.use(express.json({ limit: "1mb" }));
  api.use(healthRouter(deps.prisma));
  api.use(adminAuth(deps.adminToken));
  api.use(statsRouter(deps.prisma));
  api.use(reposRouter(deps.prisma));
  api.use(reviewsRouter(deps.prisma));
  api.use(findingsRouter(deps.prisma));
  api.use(benchRouter(deps.prisma));
  app.use("/api", api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
