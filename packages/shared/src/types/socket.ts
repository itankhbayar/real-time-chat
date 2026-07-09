/**
 * Socket.io event names — single source of truth for client and server.
 */
export const SocketEvent = {
  // Client → Server
  MESSAGE_SEND: "message:send",
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",
  CONVERSATION_JOIN: "conversation:join",
  CONVERSATION_LEAVE: "conversation:leave",

  // Server → Client
  MESSAGE_NEW: "message:new",
  TYPING_START_BROADCAST: "typing:start",
  TYPING_STOP_BROADCAST: "typing:stop",
  USER_ONLINE: "user:online",
  USER_OFFLINE: "user:offline",
} as const;

export type SocketEventName = (typeof SocketEvent)[keyof typeof SocketEvent];

export interface SocketMessageSendPayload {
  conversationId: string;
  content: string;
}

export interface SocketConversationPayload {
  conversationId: string;
}

export interface SocketTypingPayload {
  conversationId: string;
}

export interface SocketTypingBroadcast {
  conversationId: string;
  userId: string;
}

export interface SocketPresenceBroadcast {
  userId: string;
}

/**
 * Acknowledgement envelope for events that use Socket.io acks
 * (mirrors REST success/error shape where practical).
 */
export type SocketAck<T> =
  | { success: true; data: T }
  | { success: false; message: string; code: string };
