import { Router } from "express";
import type { Prisma, PrismaClient } from "@prisma/client";
import { UpdateRepoInput, type Paginated, type RepoDTO } from "@pr-sentinel/shared";
import { HttpError } from "../lib/http-error.js";
import { parseRepoSettings, toRepoDTO } from "../lib/mappers.js";
import { PageQuery, pageArgs, paginated } from "../lib/pagination.js";

export function reposRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/repos", async (req, res) => {
    const page = PageQuery.parse(req.query);
    const [repos, total] = await Promise.all([
      prisma.repository.findMany({
        orderBy: { fullName: "asc" },
        include: { _count: { select: { reviews: true } } },
        ...pageArgs(page),
      }),
      prisma.repository.count(),
    ]);
    const body: Paginated<RepoDTO> = paginated(repos.map(toRepoDTO), total, page);
    res.json(body);
  });

  router.patch("/repos/:id", async (req, res) => {
    const input = UpdateRepoInput.parse(req.body);
    const existing = await prisma.repository.findUnique({ where: { id: req.params.id } });
    if (!existing) throw HttpError.notFound("Repository");

    const settings = input.settings ? { ...parseRepoSettings(existing.settings), ...input.settings } : undefined;
    const repo = await prisma.repository.update({
      where: { id: existing.id },
      data: {
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(settings ? { settings: settings as Prisma.InputJsonObject } : {}),
      },
      include: { _count: { select: { reviews: true } } },
    });
    const body: RepoDTO = toRepoDTO(repo);
    res.json(body);
  });

  return router;
}
