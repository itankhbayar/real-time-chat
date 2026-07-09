import type { Conversation, ConversationMember, User } from "@chat/database";
import type { ConversationDto } from "@chat/shared";
import { toPublicUser } from "./user-mapper";

type MemberWithUser = ConversationMember & { user: User };

type ConversationWithMembers = Conversation & {
  members: MemberWithUser[];
};

export function toConversationDto(
  conversation: ConversationWithMembers,
): ConversationDto {
  return {
    id: conversation.id,
    type: conversation.type,
    name: conversation.name,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
    members: conversation.members.map((member) => ({
      id: member.id,
      userId: member.userId,
      joinedAt: member.joinedAt.toISOString(),
      user: toPublicUser(member.user),
    })),
  };
}
