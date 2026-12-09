import { z } from "zod";

// Load apps/api/.env when present (Node >= 21.7). Real environment variables win.
try {
  process.loadEnvFile();
} catch {
  /* no .env file: rely on the process environment */
}

const optionalString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v : undefined));

const boolish = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)),
  ADMIN_TOKEN: optionalString,

  DATABASE_URL: z.string().default("postgresql://sentinel:sentinel@localhost:5432/sentinel"),
  REDIS_URL: z.string().default("redis://localhost:6379"),

  ANTHROPIC_API_KEY: optionalString,
  REVIEW_MODEL: z.string().default("claude-sonnet-5-5"),
  SELF_CHECK_MODEL: z.string().default("claude-haiku-5-5"),
  REVIEW_SELF_CHECK: boolish.default("true"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),

  GITHUB_APP_ID: optionalString,
  GITHUB_PRIVATE_KEY: optionalString.transform((v) => v?.replace(/\\n/g, "\n")),
  GITHUB_WEBHOOK_SECRET: optionalString,
});

export type Env = z.infer<typeof EnvSchema>;

function load(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  // Prisma reads DATABASE_URL from the environment directly.
  process.env.DATABASE_URL ??= parsed.data.DATABASE_URL;
  return parsed.data;
}

export const env = load();

/** Throw a clear error when a variable required by a specific process is missing. */
export function requireEnv<K extends keyof Env>(key: K): NonNullable<Env[K]> {
  const value = env[key];
  if (value === undefined || value === null || value === "") {
    throw new Error(`${String(key)} is required for this process. See apps/api/.env.example.`);
  }
  return value as NonNullable<Env[K]>;
}
