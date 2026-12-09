import { pino } from "pino";
import { vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { createApp, type AppDeps } from "../src/app.js";
import type { EnqueueReview } from "../src/queue.js";

/** A Prisma stand-in: only the delegates/methods a test configures exist. */
export function fakePrisma() {
  return {
    $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
    review: { findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn(), aggregate: vi.fn() },
    finding: { findUnique: vi.fn(), update: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
    repository: { findMany: vi.fn(), findUnique: vi.fn(), update: vi.fn(), count: vi.fn() },
    benchRun: { findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn() },
  };
}
export type FakePrisma = ReturnType<typeof fakePrisma>;

export function testApp(overrides: Partial<AppDeps> & { prisma?: FakePrisma } = {}) {
  const prisma = overrides.prisma ?? fakePrisma();
  const enqueueReview = (overrides.enqueueReview ?? vi.fn<EnqueueReview>(async (_data, jobId) => ({ jobId, deduplicated: false }))) as ReturnType<
    typeof vi.fn<EnqueueReview>
  >;
  const app = createApp({
    logger: pino({ level: "silent" }),
    corsOrigins: ["http://localhost:3000"],
    webhookSecret: "test-secret",
    ...overrides,
    prisma: prisma as unknown as PrismaClient,
    enqueueReview,
  });
  return { app, prisma, enqueueReview };
}
