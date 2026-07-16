import type { PublicUser } from "./user";

export type MessageType = "TEXT" | "IMAGE" | "FILE";

/**
 * Message payload for REST and Socket.io.
 * Always includes the sender profile so clients can render without an extra fetch.
 */
export interface MessageDto {
  id: string;
  conversationId: string;
  content: string;
  type: MessageType;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentMime: string | null;
  attachmentSize: number | null;
  /** ISO timestamp when content was last edited; null if never edited. */
  editedAt: string | null;
  /** Soft-deleted messages keep their place in the thread. */
  deletedAt: string | null;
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

/** Full-text-ish search results (newest first). */
export interface MessageSearchDto {
  messages: MessageDto[];
  query: string;
}

/** Result of POST /api/uploads */
export interface UploadedFileDto {
  url: string;
  name: string;
  mime: string;
  size: number;
  type: "IMAGE" | "FILE";
}

/** Result of "delete for me" — message removed only for this user. */
export interface MessageHiddenDto {
  id: string;
  conversationId: string;
  scope: "me";
}
