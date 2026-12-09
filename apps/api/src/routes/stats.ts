import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { StatsDTO } from "@pr-sentinel/shared";

const StatsQuery = z.object({ days: z.coerce.number().int().min(1).max(90).default(14) });

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function statsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/stats", async (req, res) => {
    const { days } = StatsQuery.parse(req.query);
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));

    const [totalReviews, totalFindings, cost, feedback, recent] = await Promise.all([
      prisma.review.count(),
      prisma.finding.count(),
      prisma.review.aggregate({ _sum: { costUsd: true } }),
      prisma.finding.groupBy({ by: ["feedback"], _count: { _all: true } }),
      prisma.review.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true, _count: { select: { findings: true } } },
      }),
    ]);

    const countFor = (f: string) => feedback.find((g) => g.feedback === f)?._count._all ?? 0;
    const useful = countFor("useful");
    const falsePositives = countFor("false_positive");

    const byDay = new Map<string, { reviews: number; findings: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      byDay.set(dayKey(d), { reviews: 0, findings: 0 });
    }
    for (const r of recent) {
      const bucket = byDay.get(dayKey(r.createdAt));
      if (bucket) {
        bucket.reviews++;
        bucket.findings += r._count.findings;
      }
    }

    const body: StatsDTO = {
      totalReviews,
      totalFindings,
      totalCostUsd: Math.round((cost._sum.costUsd ?? 0) * 10_000) / 10_000,
      // Share of rated findings marked as false positives (unrated findings are excluded).
      falsePositiveRate: useful + falsePositives === 0 ? 0 : Math.round((falsePositives / (useful + falsePositives)) * 1000) / 1000,
      reviewsByDay: [...byDay.entries()].map(([date, v]) => ({ date, ...v })),
    };
    res.json(body);
  });

  return router;
}
