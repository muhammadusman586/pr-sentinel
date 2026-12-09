import request from "supertest";
import { describe, expect, it } from "vitest";
import { Paginated, RepoDTO, ReviewDetailDTO, ReviewSummaryDTO, StatsDTO } from "@pr-sentinel/shared";
import { testApp } from "./helpers.js";

const now = new Date("2026-12-08T10:00:00.000Z");

const reviewRow = {
  id: "rev_1",
  repoId: "repo_1",
  prNumber: 42,
  prTitle: "Add idempotency keys",
  headSha: "a".repeat(40),
  status: "done",
  model: "claude-sonnet-5-5",
  inputTokens: 12000,
  outputTokens: 900,
  costUsd: 0.0495,
  latencyMs: 18000,
  error: null,
  githubReviewId: null,
  createdAt: now,
  updatedAt: now,
  repo: { fullName: "acme-labs/payments-api" },
  _count: { findings: 2 },
};

describe("GET /api/health", () => {
  it("returns ok when the database answers", async () => {
    const { app } = testApp();
    const res = await request(app).get("/api/health").expect(200);
    expect(res.body).toMatchObject({ status: "ok", db: "up" });
    expect(typeof res.body.uptimeSec).toBe("number");
  });

  it("returns 503 degraded when the database is down", async () => {
    const { app, prisma } = testApp();
    prisma.$queryRaw.mockRejectedValueOnce(new Error("connection refused"));
    const res = await request(app).get("/api/health").expect(503);
    expect(res.body).toMatchObject({ status: "degraded", db: "down" });
  });

  it("sets security headers and allows the dashboard origin", async () => {
    const { app } = testApp();
    const res = await request(app).get("/api/health").set("Origin", "http://localhost:3000");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("GET /api/reviews", () => {
  it("returns a paginated list of ReviewSummaryDTO", async () => {
    const { app, prisma } = testApp();
    prisma.review.findMany.mockResolvedValue([reviewRow]);
    prisma.review.count.mockResolvedValue(31);

    const res = await request(app).get("/api/reviews?page=2&pageSize=10&status=done&repo=acme-labs/payments-api").expect(200);

    expect(Paginated(ReviewSummaryDTO).safeParse(res.body).success).toBe(true);
    expect(res.body).toMatchObject({ total: 31, page: 2, pageSize: 10 });
    expect(res.body.items[0]).toEqual({
      id: "rev_1",
      repoFullName: "acme-labs/payments-api",
      prNumber: 42,
      prTitle: "Add idempotency keys",
      headSha: "a".repeat(40),
      status: "done",
      model: "claude-sonnet-5-5",
      findingsCount: 2,
      costUsd: 0.0495,
      latencyMs: 18000,
      createdAt: now.toISOString(),
    });
    const args = prisma.review.findMany.mock.calls[0]![0];
    expect(args).toMatchObject({ skip: 10, take: 10, orderBy: { createdAt: "desc" } });
    expect(args.where).toEqual({
      status: "done",
      OR: [{ repoId: "acme-labs/payments-api" }, { repo: { fullName: "acme-labs/payments-api" } }],
    });
  });

  it("rejects invalid query params with a validation error", async () => {
    const { app } = testApp();
    const res = await request(app).get("/api/reviews?pageSize=500&status=bogus").expect(400);
    expect(res.body.error.code).toBe("validation_error");
    expect(res.body.error.details.map((d: { path: string }) => d.path).sort()).toEqual(["pageSize", "status"]);
  });
});

describe("GET /api/reviews/:id", () => {
  it("returns the review with findings mapped to FindingDTO", async () => {
    const { app, prisma } = testApp();
    prisma.review.findUnique.mockResolvedValue({
      ...reviewRow,
      findings: [
        { id: "f2", reviewId: "rev_1", file: "b.ts", startLine: 3, endLine: 3, severity: "low", category: "style", title: "Nit", explanation: "x", suggestion: null, confidence: 0.7, githubCommentId: null, feedback: "none", createdAt: now },
        { id: "f1", reviewId: "rev_1", file: "a.ts", startLine: 9, endLine: 10, severity: "critical", category: "error_handling", title: "Swallowed error", explanation: "y", suggestion: "throw err;", confidence: 0.9, githubCommentId: 2_400_000_123n, feedback: "useful", createdAt: now },
      ],
    });
    const res = await request(app).get("/api/reviews/rev_1").expect(200);
    expect(ReviewDetailDTO.safeParse(res.body).success).toBe(true);
    expect(res.body.findings.map((f: { id: string }) => f.id)).toEqual(["f1", "f2"]);
    expect(res.body.findings[0]).toMatchObject({ category: "error-handling", githubCommentId: 2_400_000_123, suggestion: "throw err;" });
    expect(res.body.findings[1].suggestion).toBeUndefined();
  });

  it("returns 404 for an unknown review", async () => {
    const { app, prisma } = testApp();
    prisma.review.findUnique.mockResolvedValue(null);
    const res = await request(app).get("/api/reviews/nope").expect(404);
    expect(res.body).toEqual({ error: { code: "not_found", message: "Review not found" } });
  });
});

describe("other routes", () => {
  it("GET /api/repos returns Paginated<RepoDTO> with default settings filled in", async () => {
    const { app, prisma } = testApp();
    prisma.repository.findMany.mockResolvedValue([
      { id: "r1", installationId: "i1", fullName: "acme-labs/x", enabled: true, settings: { ignorePaths: ["docs/**"] }, createdAt: now, _count: { reviews: 3 } },
    ]);
    prisma.repository.count.mockResolvedValue(1);
    const res = await request(app).get("/api/repos").expect(200);
    expect(Paginated(RepoDTO).safeParse(res.body).success).toBe(true);
    expect(res.body.items[0].settings).toEqual({ confidenceThreshold: 0.6, ignorePaths: ["docs/**"] });
  });

  it("GET /api/stats fills every day and computes the false-positive rate", async () => {
    const { app, prisma } = testApp();
    prisma.review.count.mockResolvedValue(3);
    prisma.finding.count.mockResolvedValue(5);
    prisma.review.aggregate.mockResolvedValue({ _sum: { costUsd: 0.12345 } });
    prisma.finding.groupBy.mockResolvedValue([
      { feedback: "useful", _count: { _all: 3 } },
      { feedback: "false_positive", _count: { _all: 1 } },
      { feedback: "none", _count: { _all: 1 } },
    ]);
    prisma.review.findMany.mockResolvedValue([{ createdAt: new Date(), _count: { findings: 2 } }]);
    const res = await request(app).get("/api/stats").expect(200);
    expect(StatsDTO.safeParse(res.body).success).toBe(true);
    expect(res.body).toMatchObject({ totalReviews: 3, totalFindings: 5, totalCostUsd: 0.1235, falsePositiveRate: 0.25 });
    expect(res.body.reviewsByDay).toHaveLength(14);
    expect(res.body.reviewsByDay.at(-1)).toMatchObject({ reviews: 1, findings: 2 });
  });

  it("POST /api/findings/:id/feedback validates the body", async () => {
    const { app } = testApp();
    const res = await request(app).post("/api/findings/f1/feedback").send({ feedback: "meh" }).expect(400);
    expect(res.body.error.code).toBe("validation_error");
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const { app } = testApp();
    const res = await request(app).get("/api/nope").expect(404);
    expect(res.body.error.code).toBe("not_found");
  });

  it("requires the admin token when one is configured (health stays public)", async () => {
    const { app, prisma } = testApp({ adminToken: "s3cret" });
    prisma.repository.findMany.mockResolvedValue([]);
    prisma.repository.count.mockResolvedValue(0);
    await request(app).get("/api/health").expect(200);
    await request(app).get("/api/repos").expect(401);
    await request(app).get("/api/repos").set("Authorization", "Bearer wrong!").expect(401);
    await request(app).get("/api/repos").set("Authorization", "Bearer s3cret").expect(200);
  });
});
