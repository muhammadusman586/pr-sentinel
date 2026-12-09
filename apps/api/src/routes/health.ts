import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { HealthDTO } from "@pr-sentinel/shared";
import { env } from "../env.js";

export function healthRouter(prisma: PrismaClient): Router {
  const router = Router();
  router.get("/health", async (_req, res) => {
    const db = await prisma.$queryRaw`SELECT 1`.then(
      () => "up" as const,
      () => "down" as const,
    );
    const body: HealthDTO = {
      status: db === "up" ? "ok" : "degraded",
      db,
      uptimeSec: Math.round(process.uptime()),
      time: new Date().toISOString(),
      anthropicConfigured: Boolean(env.ANTHROPIC_API_KEY),
      githubAppConfigured: Boolean(env.GITHUB_APP_ID && env.GITHUB_PRIVATE_KEY),
    };
    res.status(db === "up" ? 200 : 503).json(body);
  });
  return router;
}
