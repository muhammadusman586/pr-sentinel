import { Queue, type ConnectionOptions, type JobsOptions } from "bullmq";

export const REVIEW_QUEUE = "pr-reviews";

export interface ReviewJobData {
  installationId: number;
  owner: string;
  repo: string;
  repoFullName: string;
  prNumber: number;
  /** Absent for `/sentinel review` comments; the worker resolves the current head. */
  headSha?: string;
  prTitle?: string;
  trigger: "opened" | "synchronize" | "reopened" | "comment";
  deliveryId?: string;
}

export interface EnqueueResult {
  jobId: string;
  deduplicated: boolean;
}

export type EnqueueReview = (data: ReviewJobData, jobId: string) => Promise<EnqueueResult>;

/** Idempotency key: one review per repo, PR and head commit. */
export function reviewJobId(repoFullName: string, prNumber: number, headSha: string): string {
  return `${repoFullName}#${prNumber}#${headSha}`;
}

export const REVIEW_JOB_OPTIONS: JobsOptions = {
  attempts: 4,
  backoff: { type: "exponential", delay: 15_000 },
  // Keep finished job ids around for a day so redelivered webhooks stay deduplicated.
  removeOnComplete: { age: 24 * 3600, count: 5000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

/** BullMQ connection options from a redis:// or rediss:// URL. */
export function redisConnection(url: string, opts: { worker?: boolean } = {}): ConnectionOptions {
  const u = new URL(url);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username ? decodeURIComponent(u.username) : undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: u.pathname.length > 1 ? Number(u.pathname.slice(1)) : undefined,
    tls: u.protocol === "rediss:" ? {} : undefined,
    // Workers must block indefinitely; producers should fail fast instead of hanging requests.
    maxRetriesPerRequest: opts.worker ? null : 3,
  };
}

export function createReviewQueue(redisUrl: string): { queue: Queue<ReviewJobData>; enqueue: EnqueueReview } {
  const queue = new Queue<ReviewJobData>(REVIEW_QUEUE, {
    connection: redisConnection(redisUrl),
    defaultJobOptions: REVIEW_JOB_OPTIONS,
  });

  const enqueue: EnqueueReview = async (data, jobId) => {
    const existing = await queue.getJob(jobId);
    if (existing) return { jobId, deduplicated: true };
    await queue.add("review", data, { jobId });
    return { jobId, deduplicated: false };
  };

  return { queue, enqueue };
}
