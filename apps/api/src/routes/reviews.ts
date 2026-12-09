import { Router } from "express";
import type { Prisma, PrismaClient } from "@prisma/client";
import { ReviewListQuery, type Paginated, type ReviewDetailDTO, type ReviewSummaryDTO } from "@pr-sentinel/shared";
import { HttpError } from "../lib/http-error.js";
import { toReviewDetailDTO, toReviewSummaryDTO } from "../lib/mappers.js";
import { pageArgs, paginated } from "../lib/pagination.js";

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

export function reviewsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get("/reviews", async (req, res) => {
    const query = ReviewListQuery.parse(req.query);
    const where: Prisma.ReviewWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      // `repo` accepts either the repository id or its full name (owner/name).
      ...(query.repo ? { OR: [{ repoId: query.repo }, { repo: { fullName: query.repo } }] } : {}),
    };
    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: { repo: { select: { fullName: true } }, _count: { select: { findings: true } } },
        ...pageArgs(query),
      }),
      prisma.review.count({ where }),
    ]);
    const body: Paginated<ReviewSummaryDTO> = paginated(
      reviews.map((r) => toReviewSummaryDTO(r)),
      total,
      query,
    );
    res.json(body);
  });

  router.get("/reviews/:id", async (req, res) => {
    const review = await prisma.review.findUnique({
      where: { id: req.params.id },
      include: { repo: { select: { fullName: true } }, findings: true },
    });
    if (!review) throw HttpError.notFound("Review");
    review.findings.sort(
      (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.file.localeCompare(b.file) || a.startLine - b.startLine,
    );
    const body: ReviewDetailDTO = toReviewDetailDTO(review);
    res.json(body);
  });

  return router;
}
