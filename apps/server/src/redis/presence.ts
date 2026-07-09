import { getRedisClient } from "./client";
import {
  RedisKeys,
  SOCKET_USER_TTL_SECONDS,
} from "./keys";

export type PresenceAddResult = {
  /** True when this was the user's first active socket across the cluster. */
  wentOnline: boolean;
  socketCount: number;
};

export type PresenceRemoveResult = {
  /** True when the user has no remaining sockets across the cluster. */
  wentOffline: boolean;
  socketCount: number;
};

/**
 * Atomic add: SADD + SCARD in one round-trip to avoid multi-instance races.
 * Returns [added (0|1), socketCount].
 */
const ADD_SOCKET_LUA = `
local added = redis.call('SADD', KEYS[1], ARGV[1])
local count = redis.call('SCARD', KEYS[1])
return {added, count}
`;

/**
 * Atomic remove: SREM + SCARD.
 * Returns socketCount after removal.
 */
const REMOVE_SOCKET_LUA = `
redis.call('SREM', KEYS[1], ARGV[1])
local count = redis.call('SCARD', KEYS[1])
return count
`;

/**
 * Cluster-safe presence backed by Redis.
 * A user is online iff their socket SET is non-empty.
 */
export class PresenceService {
  /**
   * Register a socket for a user (supports multiple tabs / instances).
   */
  async addSocket(userId: string, socketId: string): Promise<PresenceAddResult> {
    const redis = getRedisClient();
    const socketsKey = RedisKeys.userSockets(userId);
    const now = new Date().toISOString();

    const result = (await redis.eval(
      ADD_SOCKET_LUA,
      1,
      socketsKey,
      socketId,
    )) as [number, number];

    const added = Number(result[0]);
    const socketCount = Number(result[1]);
    const wentOnline = added === 1 && socketCount === 1;

    await redis
      .multi()
      .set(
        RedisKeys.socketUser(socketId),
        userId,
        "EX",
        SOCKET_USER_TTL_SECONDS,
      )
      .sadd(RedisKeys.onlineUsers(), userId)
      .set(RedisKeys.lastSeen(userId), now)
      .exec();

    return { wentOnline, socketCount };
  }

  /**
   * Remove a socket (disconnect). Marks offline only when last socket is gone.
   */
  async removeSocket(
    userId: string,
    socketId: string,
  ): Promise<PresenceRemoveResult> {
    const redis = getRedisClient();
    const socketsKey = RedisKeys.userSockets(userId);
    const now = new Date().toISOString();

    const socketCount = Number(
      await redis.eval(REMOVE_SOCKET_LUA, 1, socketsKey, socketId),
    );

    await redis.del(RedisKeys.socketUser(socketId));

    if (socketCount === 0) {
      await redis
        .multi()
        .del(socketsKey)
        .srem(RedisKeys.onlineUsers(), userId)
        .set(RedisKeys.lastSeen(userId), now)
        .exec();

      return { wentOffline: true, socketCount: 0 };
    }

    await redis.set(RedisKeys.lastSeen(userId), now);
    return { wentOffline: false, socketCount };
  }

  async isOnline(userId: string): Promise<boolean> {
    const count = await getRedisClient().scard(RedisKeys.userSockets(userId));
    return count > 0;
  }

  async getOnlineUserIds(): Promise<string[]> {
    return getRedisClient().smembers(RedisKeys.onlineUsers());
  }

  async getLastSeen(userId: string): Promise<string | null> {
    return getRedisClient().get(RedisKeys.lastSeen(userId));
  }

  async getSocketCount(userId: string): Promise<number> {
    return getRedisClient().scard(RedisKeys.userSockets(userId));
  }
}

export const presenceService = new PresenceService();
