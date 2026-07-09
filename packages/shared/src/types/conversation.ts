import type { PublicUser } from "./user";

export type ConversationType = "DIRECT" | "GROUP";

export interface ConversationMemberDto {
  id: string;
  userId: string;
  joinedAt: string;
  user: PublicUser;
}

/**
 * Conversation payload returned by REST APIs.
 * Members are always included so clients can render titles/avatars for DMs.
 */
export interface ConversationDto {
  id: string;
  type: ConversationType;
  name: string | null;
  createdAt: string;
  updatedAt: string;
  members: ConversationMemberDto[];
}
