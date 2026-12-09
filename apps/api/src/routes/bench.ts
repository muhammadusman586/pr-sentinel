import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import type { BenchRunDTO, BenchRunDetailDTO, Paginated } from "@pr-sentinel/shared";
import { HttpError } from "../lib/http-error.js";
import { toBenchRunDTO, toBenchRunDetailDTO } from "../lib/mappers.js";
import { PageQuery, pageArgs, paginated } from "../lib/pagination.js";

export function benchRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/bench/runs", async (req, res) => {
    const page = PageQuery.parse(req.query);
    const [runs, total] = await Promise.all([
      prisma.benchRun.findMany({ orderBy: { createdAt: "desc" }, ...pageArgs(page) }),
      prisma.benchRun.count(),
    ]);
    const body: Paginated<BenchRunDTO> = paginated(runs.map(toBenchRunDTO), total, page);
    res.json(body);
  });

  router.get("/bench/runs/:id", async (req, res) => {
    const run = await prisma.benchRun.findUnique({
      where: { id: req.params.id },
      include: { cases: { orderBy: [{ kind: "asc" }, { caseId: "asc" }] } },
    });
    if (!run) throw HttpError.notFound("Benchmark run");
    const body: BenchRunDetailDTO = toBenchRunDetailDTO(run);
    res.json(body);
  });

  return router;
}
