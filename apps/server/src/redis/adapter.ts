import type { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import type Redis from "ioredis";
import { createRedisConnection } from "./client";
import { env } from "../config/env";

let pubClient: Redis | null = null;
let subClient: Redis | null = null;

/**
 * Attach the official Socket.io Redis adapter so room emits work
 * across multiple Node processes / hosts.
 *
 * Uses two ioredis connections:
 * - pub: publishes adapter messages
 * - sub: subscribes (must be a separate connection)
 */
export async function setupSocketRedisAdapter(io: Server): Promise<void> {
  pubClient = createRedisConnection("adapter-pub");
  subClient = createRedisConnection("adapter-sub");

  // Wait until both clients are ready before attaching the adapter.
  await Promise.all([waitUntilReady(pubClient), waitUntilReady(subClient)]);

  io.adapter(createAdapter(pubClient, subClient));

  console.log(
    `[socket] redis adapter enabled (${maskRedisUrl(env.REDIS_URL)})`,
  );
}

export async function closeSocketRedisAdapter(): Promise<void> {
  const clients = [pubClient, subClient].filter(Boolean) as Redis[];
  pubClient = null;
  subClient = null;

  await Promise.all(
    clients.map(async (client) => {
      try {
        await client.quit();
      } catch {
        client.disconnect();
      }
    }),
  );
}

function waitUntilReady(client: Redis): Promise<void> {
  if (client.status === "ready") {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      client.off("ready", onReady);
      client.off("error", onError);
    };

    client.once("ready", onReady);
    client.once("error", onError);
  });
}

function maskRedisUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.password) {
      parsed.password = "***";
    }
    return parsed.toString();
  } catch {
    return "redis://***";
  }
}
