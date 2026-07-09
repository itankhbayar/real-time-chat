import Redis from "ioredis";
import { env } from "../config/env";

let redis: Redis | null = null;
let connecting: Promise<Redis> | null = null;

/**
 * Shared Redis client for presence, typing, and health checks.
 * Socket.io adapter uses dedicated pub/sub duplicates (see adapter.ts).
 */
export function getRedisClient(): Redis {
  if (!redis) {
    throw new Error(
      "Redis client is not initialized. Call initRedis() during bootstrap.",
    );
  }
  return redis;
}

export function isRedisReady(): boolean {
  return redis?.status === "ready";
}

/**
 * Create the primary Redis connection with production-friendly reconnect.
 * ioredis auto-connects; we wait until ready (or fail fast on boot).
 */
export async function initRedis(): Promise<Redis> {
  if (redis && redis.status === "ready") {
    return redis;
  }

  if (connecting) {
    return connecting;
  }

  connecting = (async () => {
    const client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
      retryStrategy(times) {
        // Exponential backoff capped at 3s — keep trying (production durability).
        const delay = Math.min(times * 200, 3000);
        if (env.NODE_ENV === "development") {
          console.warn(`[redis] reconnect attempt ${times}, next in ${delay}ms`);
        }
        return delay;
      },
    });

    client.on("connect", () => {
      if (env.NODE_ENV === "development") {
        console.log("[redis] connecting…");
      }
    });

    client.on("ready", () => {
      console.log("[redis] ready");
    });

    client.on("error", (error) => {
      console.error("[redis] error", error.message);
    });

    client.on("close", () => {
      if (env.NODE_ENV === "development") {
        console.warn("[redis] connection closed");
      }
    });

    client.on("reconnecting", () => {
      if (env.NODE_ENV === "development") {
        console.warn("[redis] reconnecting…");
      }
    });

    // Ensure we can actually talk to Redis before accepting traffic.
    await client.ping();
    redis = client;
    return client;
  })();

  try {
    return await connecting;
  } finally {
    connecting = null;
  }
}

/** Lightweight health probe used by readiness endpoint. */
export async function pingRedis(): Promise<boolean> {
  try {
    if (!redis) {
      return false;
    }
    const result = await redis.ping();
    return result === "PONG";
  } catch {
    return false;
  }
}

export async function closeRedis(): Promise<void> {
  if (!redis) {
    return;
  }
  const client = redis;
  redis = null;
  try {
    await client.quit();
  } catch {
    client.disconnect();
  }
}

/**
 * Factory for additional connections (adapter pub/sub).
 * Shares URL + reconnect policy with the primary client.
 */
export function createRedisConnection(label: string): Redis {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    retryStrategy(times) {
      return Math.min(times * 200, 3000);
    },
  });

  client.on("error", (error) => {
    console.error(`[redis:${label}] error`, error.message);
  });

  return client;
}
