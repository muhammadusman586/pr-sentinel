import { createHmac } from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { testApp } from "./helpers.js";

const SECRET = "test-secret";
const sign = (body: string, secret = SECRET) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

const prEvent = (action: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    action,
    number: 7,
    pull_request: { title: "Fix cart total", draft: false, head: { sha: "abc123" }, ...extra },
    repository: { full_name: "acme-labs/storefront-web", name: "storefront-web", owner: { login: "acme-labs" } },
    installation: { id: 99 },
  });

function post(app: ReturnType<typeof testApp>["app"], body: string, headers: Record<string, string>) {
  return request(app)
    .post("/webhooks/github")
    .set("Content-Type", "application/json")
    .set("X-GitHub-Delivery", "delivery-1")
    .set(headers)
    .send(body);
}

describe("POST /webhooks/github", () => {
  it("rejects requests without a signature", async () => {
    const { app, enqueueReview } = testApp();
    const res = await post(app, prEvent("opened"), { "X-GitHub-Event": "pull_request" }).expect(401);
    expect(res.body.error.code).toBe("unauthorized");
    expect(enqueueReview).not.toHaveBeenCalled();
  });

  it("rejects an invalid signature", async () => {
    const { app, enqueueReview } = testApp();
    const body = prEvent("opened");
    await post(app, body, { "X-GitHub-Event": "pull_request", "X-Hub-Signature-256": sign(body, "wrong-secret") }).expect(401);
    expect(enqueueReview).not.toHaveBeenCalled();
  });

  it("rejects a valid signature for a tampered body", async () => {
    const { app, enqueueReview } = testApp();
    const signature = sign(prEvent("opened"));
    await post(app, prEvent("opened", { title: "tampered" }), { "X-GitHub-Event": "pull_request", "X-Hub-Signature-256": signature }).expect(401);
    expect(enqueueReview).not.toHaveBeenCalled();
  });

  it("returns 503 when no webhook secret is configured", async () => {
    const { app } = testApp({ webhookSecret: undefined });
    const body = prEvent("opened");
    await post(app, body, { "X-GitHub-Event": "pull_request", "X-Hub-Signature-256": sign(body) }).expect(503);
  });

  it.each(["opened", "synchronize", "reopened"])("enqueues a review on pull_request.%s with an idempotent job id", async (action) => {
    const { app, enqueueReview } = testApp();
    const body = prEvent(action);
    const res = await post(app, body, { "X-GitHub-Event": "pull_request", "X-Hub-Signature-256": sign(body) }).expect(202);
    expect(res.body).toEqual({ status: "queued", jobId: "acme-labs/storefront-web#7#abc123" });
    expect(enqueueReview).toHaveBeenCalledWith(
      {
        installationId: 99,
        owner: "acme-labs",
        repo: "storefront-web",
        repoFullName: "acme-labs/storefront-web",
        prNumber: 7,
        headSha: "abc123",
        prTitle: "Fix cart total",
        trigger: action,
        deliveryId: "delivery-1",
      },
      "acme-labs/storefront-web#7#abc123",
    );
  });

  it("reports duplicates from the queue", async () => {
    const { app } = testApp({ enqueueReview: async (_d, jobId) => ({ jobId, deduplicated: true }) });
    const body = prEvent("synchronize");
    const res = await post(app, body, { "X-GitHub-Event": "pull_request", "X-Hub-Signature-256": sign(body) }).expect(202);
    expect(res.body.status).toBe("duplicate");
  });

  it("ignores closed PRs, drafts and unrelated events", async () => {
    const { app, enqueueReview } = testApp();
    for (const [event, body] of [
      ["pull_request", prEvent("closed")],
      ["pull_request", prEvent("opened", { draft: true })],
      ["push", JSON.stringify({ ref: "refs/heads/main" })],
    ] as const) {
      const res = await post(app, body, { "X-GitHub-Event": event, "X-Hub-Signature-256": sign(body) }).expect(202);
      expect(res.body.status).toBe("ignored");
    }
    expect(enqueueReview).not.toHaveBeenCalled();
  });

  it("enqueues a forced review for a `/sentinel review` PR comment", async () => {
    const { app, enqueueReview } = testApp();
    const body = JSON.stringify({
      action: "created",
      issue: { number: 7, title: "Fix cart total", pull_request: { url: "x" } },
      comment: { id: 555, body: "/sentinel review please", user: { type: "User" } },
      repository: { full_name: "acme-labs/storefront-web", name: "storefront-web", owner: { login: "acme-labs" } },
      installation: { id: 99 },
    });
    const res = await post(app, body, { "X-GitHub-Event": "issue_comment", "X-Hub-Signature-256": sign(body) }).expect(202);
    expect(res.body.jobId).toBe("acme-labs/storefront-web#7#comment-555");
    expect(enqueueReview.mock.calls[0]![0]).toMatchObject({ trigger: "comment", prNumber: 7 });
    expect(enqueueReview.mock.calls[0]![0].headSha).toBeUndefined();
  });
});
