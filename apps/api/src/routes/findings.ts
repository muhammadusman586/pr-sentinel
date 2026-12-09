import { Router } from "express";
import type { PrismaClient } from "@prisma/client";
import { FeedbackInput, type FindingDTO } from "@pr-sentinel/shared";
import { HttpError } from "../lib/http-error.js";
import { toFindingDTO } from "../lib/mappers.js";

export function findingsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.post("/findings/:id/feedback", async (req, res) => {
    const { feedback } = FeedbackInput.parse(req.body);
    const existing = await prisma.finding.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) throw HttpError.notFound("Finding");
    const finding = await prisma.finding.update({ where: { id: existing.id }, data: { feedback } });
    const body: FindingDTO = toFindingDTO(finding);
    res.json(body);
  });

  return router;
}
