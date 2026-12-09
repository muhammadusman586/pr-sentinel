import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";

/**
 * Week-1 auth: a single admin bearer token. Disabled when no token is configured
 * (local development); later replaced by a JWT shared with NextAuth.
 */
export function adminAuth(token: string | undefined): RequestHandler {
  if (!token) return (_req, _res, next) => next();
  const expected = Buffer.from(token);
  return (req, _res, next) => {
    const header = req.get("authorization") ?? "";
    const provided = Buffer.from(header.startsWith("Bearer ") ? header.slice(7) : "");
    if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return next(HttpError.unauthorized());
    }
    next();
  };
}
