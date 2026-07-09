import { getRedisClient } from "./client";
import {
  RedisKeys,
  TYPING_TTL_SECONDS,
} from "./keys";

/**
 * Cluster-safe typing state with Redis TTL.
 * No PostgreSQL writes — ephemeral only.
 */
export class TypingService {
  /**
   * Mark user as typing in a conversation. Refreshes TTL on each call.
   */
  async start(conversationId: string, userId: string): Promise<void> {
    const redis = getRedisClient();
    const typingKey = RedisKeys.typing(conversationId, userId);
    const userSetKey = RedisKeys.userTypingConversations(userId);

    await redis
      .multi()
      .set(typingKey, "1", "EX", TYPING_TTL_SECONDS)
      .sadd(userSetKey, conversationId)
      // Keep the index slightly longer than typing keys so disconnect cleanup works.
      .expire(userSetKey, TYPING_TTL_SECONDS + 5)
      .exec();
  }

  async stop(conversationId: string, userId: string): Promise<void> {
    const redis = getRedisClient();
    const typingKey = RedisKeys.typing(conversationId, userId);
    const userSetKey = RedisKeys.userTypingConversations(userId);

    await redis
      .multi()
      .del(typingKey)
      .srem(userSetKey, conversationId)
      .exec();
  }

  /**
   * Clear all typing flags for a user (disconnect).
   * @returns conversation ids that were cleared (for fan-out).
   */
  async clearUser(userId: string): Promise<string[]> {
    const redis = getRedisClient();
    const userSetKey = RedisKeys.userTypingConversations(userId);
    const conversationIds = await redis.smembers(userSetKey);

    if (conversationIds.length === 0) {
      await redis.del(userSetKey);
      return [];
    }

    const pipeline = redis.multi();
    for (const conversationId of conversationIds) {
      pipeline.del(RedisKeys.typing(conversationId, userId));
    }
    pipeline.del(userSetKey);
    await pipeline.exec();

    return conversationIds;
  }

  async isTyping(conversationId: string, userId: string): Promise<boolean> {
    const value = await getRedisClient().get(
      RedisKeys.typing(conversationId, userId),
    );
    return value === "1";
  }
}

export const typingService = new TypingService();
