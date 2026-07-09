import pino from "pino";
import { env } from "../config/env";

/**
 * Production-friendly structured logger.
 * JSON in production/test; slightly more readable fields in development.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: "chat-server",
    env: env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "refreshToken",
      "accessToken",
      "tokens.refreshToken",
      "tokens.accessToken",
    ],
    remove: true,
  },
});

export type Logger = typeof logger;
