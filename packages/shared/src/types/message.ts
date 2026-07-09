import type { PublicUser } from "./user";

/**
 * Message payload for REST and Socket.io.
 * Always includes the sender profile so clients can render without an extra fetch.
 */
export interface MessageDto {
  id: string;
  conversationId: string;
  content: string;
  createdAt: string;
  sender: PublicUser;
}

/**
 * Cursor-paginated message list (newest first).
 * `nextCursor` is null when there are no older messages.
 */
export interface MessageListDto {
  messages: MessageDto[];
  nextCursor: string | null;
  hasMore: boolean;
}
