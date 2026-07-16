import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

// Load apps/server/.env regardless of process cwd (monorepo root vs app dir).
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    /**
     * Comma-separated allowed browser origins.
     * Example: http://localhost:3000,https://app.example.com
     */
    CORS_ORIGIN: z.string().default("http://localhost:3000"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: z.string().min(1, "REDIS_URL is required"),
    JWT_ACCESS_SECRET: z
      .string()
      .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
    JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

    // Cookies (refresh token delivery)
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
    COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax"),
    COOKIE_DOMAIN: z.string().optional(),
    REFRESH_COOKIE_NAME: z.string().default("chat_refresh"),
    CSRF_COOKIE_NAME: z.string().default("chat_csrf"),

    // Rate limits (window in seconds)
    RATE_LIMIT_AUTH_WINDOW_SEC: z.coerce.number().int().positive().default(900),
    RATE_LIMIT_REGISTER_MAX: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().positive().default(20),
    RATE_LIMIT_REFRESH_MAX: z.coerce.number().int().positive().default(60),
    RATE_LIMIT_MESSAGE_WINDOW_SEC: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_MESSAGE_MAX: z.coerce.number().int().positive().default(30),
    RATE_LIMIT_TYPING_WINDOW_SEC: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_TYPING_MAX: z.coerce.number().int().positive().default(40),

    /** Absolute or relative path for uploaded chat files (local disk). */
    UPLOAD_DIR: z.string().default("uploads"),
    /** Max upload size in bytes (default 10MB). */
    MAX_UPLOAD_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .max(50_000_000)
      .default(10_000_000),

    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
  })
  .superRefine((data, ctx) => {
    if (data.COOKIE_SAME_SITE === "none" && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "COOKIE_SECURE must be true when COOKIE_SAME_SITE=none (browser requirement)",
        path: ["COOKIE_SECURE"],
      });
    }

    if (data.NODE_ENV === "production") {
      const weak = ["change-me", "dev-", "secret-min-32", "test-"];
      for (const field of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const) {
        const value = data[field];
        if (weak.some((w) => value.toLowerCase().includes(w))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${field} looks like a development placeholder; set a strong secret in production`,
            path: [field],
          });
        }
      }

      if (!data.COOKIE_SECURE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "COOKIE_SECURE must be true in production",
          path: ["COOKIE_SECURE"],
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  // Fail fast — never boot a misconfigured process.
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${details}`);
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = parsed.data;
export type Env = typeof env;

/** Parsed CORS allow-list. */
export const corsOrigins = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
