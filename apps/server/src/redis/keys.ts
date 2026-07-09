/**
 * Central Redis key layout for presence and typing.
 * Keep keys short, namespaced, and free of secrets.
 */
export const RedisKeys = {
  userSockets: (userId: string) => `presence:user:${userId}:sockets`,
  socketUser: (socketId: string) => `presence:socket:${socketId}`,
  onlineUsers: () => "presence:online",
  lastSeen: (userId: string) => `presence:user:${userId}:lastSeen`,

  typing: (conversationId: string, userId: string) =>
    `typing:c:${conversationId}:u:${userId}`,
  userTypingConversations: (userId: string) => `typing:user:${userId}`,
} as const;

/** Typing indicators auto-expire if the client stops refreshing. */
export const TYPING_TTL_SECONDS = 5;

/** Reverse socket→user mapping TTL safety net (cleaned on disconnect). */
export const SOCKET_USER_TTL_SECONDS = 60 * 60 * 24;
