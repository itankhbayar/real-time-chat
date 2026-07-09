import { getRedisClient, isRedisReady } from "./client";
import { logger } from "../utils/logger";

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window resets (best-effort). */
  retryAfterSec: number;
};

/**
 * Distributed fixed-window rate limiter (INCR + EXPIRE).
 * Works across all server instances sharing Redis.
 */
export async function consumeRateLimit(params: {
  key: string;
  limit: number;
  windowSec: number;
}): Promise<RateLimitResult> {
  const { key, limit, windowSec } = params;
  const redisKey = `rl:${key}`;

  if (!isRedisReady()) {
    // Prefer availability if Redis blips; readiness endpoint already gates traffic.
    logger.warn({ key }, "rate limit skipped — redis not ready");
    return {
      allowed: true,
      limit,
      remaining: limit,
      retryAfterSec: 0,
    };
  }

  const redis = getRedisClient();
  const count = await redis.incr(redisKey);

  if (count === 1) {
    await redis.expire(redisKey, windowSec);
  }

  let ttl = await redis.ttl(redisKey);
  if (ttl < 0) {
    await redis.expire(redisKey, windowSec);
    ttl = windowSec;
  }

  const allowed = count <= limit;
  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - count),
    retryAfterSec: Math.max(ttl, 0),
  };
}
