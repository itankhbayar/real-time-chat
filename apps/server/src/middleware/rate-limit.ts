import type { NextFunction, Request, Response } from "express";
import { ApiErrorCode } from "@chat/shared";
import { consumeRateLimit } from "../redis/rate-limit";
import { sendError } from "../utils/api-response";
import { logger } from "../utils/logger";

function clientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0]?.trim() || req.ip || "unknown";
  }
  return req.ip || "unknown";
}

/**
 * Express middleware factory — Redis-backed, multi-instance safe.
 */
export function rateLimit(options: {
  /** Logical bucket name (e.g. auth:login). */
  name: string;
  limit: number;
  windowSec: number;
  /** Defaults to client IP. */
  keyFn?: (req: Request) => string;
}) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const identity = options.keyFn?.(req) ?? clientIp(req);
      const result = await consumeRateLimit({
        key: `${options.name}:${identity}`,
        limit: options.limit,
        windowSec: options.windowSec,
      });

      res.setHeader("X-RateLimit-Limit", String(result.limit));
      res.setHeader("X-RateLimit-Remaining", String(result.remaining));

      if (!result.allowed) {
        res.setHeader("Retry-After", String(result.retryAfterSec || 1));
        logger.warn(
          {
            action: "rate_limit",
            bucket: options.name,
            identity,
            path: req.path,
          },
          "rate limit exceeded",
        );
        sendError(
          res,
          429,
          "Too many requests. Please try again later.",
          ApiErrorCode.RATE_LIMITED,
        );
        return;
      }

      next();
    } catch (error) {
      logger.error({ err: error, bucket: options.name }, "rate limit error");
      // Fail open on unexpected limiter errors.
      next();
    }
  };
}
