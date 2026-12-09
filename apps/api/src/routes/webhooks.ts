import express, { Router } from "express";
import { Webhooks } from "@octokit/webhooks";
import { z } from "zod";
import type { Logger } from "pino";
import { HttpError } from "../lib/http-error.js";
import { reviewJobId, type EnqueueReview, type ReviewJobData } from "../queue.js";

const REVIEW_ACTIONS = new Set(["opened", "synchronize", "reopened"]);
const COMMAND = /^\s*\/sentinel\s+review\b/i;

const RepoRef = z.object({
  full_name: z.string(),
  name: z.string(),
  owner: z.object({ login: z.string() }),
});
const Installation = z.object({ id: z.number().int() });

const PullRequestEvent = z.object({
  action: z.string(),
  number: z.number().int(),
  pull_request: z.object({
    title: z.string(),
    draft: z.boolean().optional(),
    head: z.object({ sha: z.string() }),
  }),
  repository: RepoRef,
  installation: Installation,
});

const IssueCommentEvent = z.object({
  action: z.string(),
  issue: z.object({ number: z.number().int(), title: z.string(), pull_request: z.unknown().optional() }),
  comment: z.object({ id: z.number().int(), body: z.string(), user: z.object({ type: z.string() }) }),
  repository: RepoRef,
  installation: Installation,
});

export interface WebhookDeps {
  secret: string | undefined;
  enqueue: EnqueueReview;
  logger: Logger;
}

/**
 * GitHub webhook receiver. It only verifies the HMAC signature and enqueues work, so it
 * answers GitHub well within its 10 s timeout. Must be mounted before express.json().
 */
export function webhooksRouter({ secret, enqueue, logger }: WebhookDeps): Router {
  const router = Router();
  const webhooks = secret ? new Webhooks({ secret }) : undefined;

  router.post("/github", express.raw({ type: "*/*", limit: "25mb" }), async (req, res) => {
    if (!webhooks) throw HttpError.unavailable("GITHUB_WEBHOOK_SECRET is not configured");

    const signature = req.get("x-hub-signature-256");
    const event = req.get("x-github-event");
    const deliveryId = req.get("x-github-delivery");
    const payload = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";

    if (!signature || !payload) throw HttpError.unauthorized("Missing webhook signature");
    const valid = await webhooks.verify(payload, signature).catch(() => false);
    if (!valid) throw HttpError.unauthorized("Invalid webhook signature");

    let body: unknown;
    try {
      body = JSON.parse(payload);
    } catch {
      throw HttpError.badRequest("Webhook payload is not valid JSON");
    }

    const log = logger.child({ deliveryId, event });
    const job = toJob(event, body, deliveryId);
    if (!job) {
      log.debug("webhook ignored");
      res.status(202).json({ status: "ignored" });
      return;
    }

    const result = await enqueue(job.data, job.jobId);
    log.info({ jobId: result.jobId, deduplicated: result.deduplicated }, "review enqueued");
    res.status(202).json({ status: result.deduplicated ? "duplicate" : "queued", jobId: result.jobId });
  });

  return router;
}

function toJob(event: string | undefined, body: unknown, deliveryId?: string): { data: ReviewJobData; jobId: string } | null {
  if (event === "pull_request") {
    const parsed = PullRequestEvent.safeParse(body);
    if (!parsed.success || !REVIEW_ACTIONS.has(parsed.data.action) || parsed.data.pull_request.draft) return null;
    const e = parsed.data;
    const data: ReviewJobData = {
      installationId: e.installation.id,
      owner: e.repository.owner.login,
      repo: e.repository.name,
      repoFullName: e.repository.full_name,
      prNumber: e.number,
      headSha: e.pull_request.head.sha,
      prTitle: e.pull_request.title,
      trigger: e.action as ReviewJobData["trigger"],
      deliveryId,
    };
    return { data, jobId: reviewJobId(data.repoFullName, data.prNumber, e.pull_request.head.sha) };
  }

  if (event === "issue_comment") {
    const parsed = IssueCommentEvent.safeParse(body);
    if (!parsed.success) return null;
    const e = parsed.data;
    if (e.action !== "created" || !e.issue.pull_request || e.comment.user.type === "Bot" || !COMMAND.test(e.comment.body)) {
      return null;
    }
    const data: ReviewJobData = {
      installationId: e.installation.id,
      owner: e.repository.owner.login,
      repo: e.repository.name,
      repoFullName: e.repository.full_name,
      prNumber: e.issue.number,
      prTitle: e.issue.title,
      trigger: "comment",
      deliveryId,
    };
    return { data, jobId: `${data.repoFullName}#${data.prNumber}#comment-${e.comment.id}` };
  }

  return null;
}
