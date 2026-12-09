import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import type { ApiError } from "@pr-sentinel/shared";
import { HttpError } from "../lib/http-error.js";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, "not_found", `Route ${req.method} ${req.path} not found`));
};

/** Maps known errors to the ApiError envelope; everything else becomes a 500 without leaking internals. */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let status = 500;
  let body: ApiError = { error: { code: "internal_error", message: "Internal server error" } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { code: err.code, message: err.message, details: err.details } };
  } else if (err instanceof ZodError) {
    status = 400;
    body = {
      error: {
        code: "validation_error",
        message: "Invalid request",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    };
  } else if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
    status = 404;
    body = { error: { code: "not_found", message: "Resource not found" } };
  } else if (typeof err === "object" && err !== null && "type" in err && err.type === "entity.parse.failed") {
    status = 400;
    body = { error: { code: "invalid_json", message: "Malformed JSON body" } };
  }

  if (status >= 500) req.log?.error({ err }, "request failed");
  else req.log?.debug({ err: { message: (err as Error)?.message } }, "request rejected");

  res.status(status).json(body);
};
