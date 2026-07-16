import type { MessageDto } from "./message";
import type { PublicUser } from "./user";

export type ConversationType = "DIRECT" | "GROUP";

export interface ConversationMemberDto {
  id: string;
  userId: string;
  joinedAt: string;
  /** ISO timestamp of how far this member has read; null = never marked read. */
  lastReadAt: string | null;
  user: PublicUser;
}

/**
 * Conversation payload returned by REST APIs.
 * Members are always included so clients can render titles/avatars for DMs.
 * `unreadCount` is relative to the authenticated viewer.
 * `lastMessage` powers sidebar previews (null when empty).
 */
export interface ConversationDto {
  id: string;
  type: ConversationType;
  name: string | null;
  createdAt: string;
  updatedAt: string;
  members: ConversationMemberDto[];
  /** Messages from others after the viewer's lastReadAt. */
  unreadCount: number;
  /** Newest message in the thread, if any. */
  lastMessage: MessageDto | null;
}

/** Result of marking a conversation as read. */
export interface ConversationReadDto {
  conversationId: string;
  userId: string;
  lastReadAt: string;
}
