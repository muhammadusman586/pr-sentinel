import { pino } from "pino";
import { env } from "./env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "pr-sentinel-api" },
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie", "req.headers['x-hub-signature-256']"],
    censor: "[redacted]",
  },
  ...(env.NODE_ENV === "development"
    ? { transport: { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname,service" } } }
    : {}),
});

export type Logger = typeof logger;
