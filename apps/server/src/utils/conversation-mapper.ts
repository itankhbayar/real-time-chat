import type { Conversation, ConversationMember, Message, User } from "@chat/database";
import type { ConversationDto } from "@chat/shared";
import { toMessageDto } from "./message-mapper";
import { toPublicUser } from "./user-mapper";

type MemberWithUser = ConversationMember & { user: User };

type MessageWithSender = Message & { sender: User };

type ConversationWithMembers = Conversation & {
  members: MemberWithUser[];
  messages?: MessageWithSender[];
};

export function toConversationDto(
  conversation: ConversationWithMembers,
  unreadCount = 0,
): ConversationDto {
  const latest = conversation.messages?.[0] ?? null;

  return {
    id: conversation.id,
    type: conversation.type,
    name: conversation.name,
    createdAt: conversation.createdAt.toISOString(),
    updatedAt: conversation.updatedAt.toISOString(),
    unreadCount,
    lastMessage: latest ? toMessageDto(latest) : null,
    members: conversation.members.map((member) => ({
      id: member.id,
      userId: member.userId,
      joinedAt: member.joinedAt.toISOString(),
      lastReadAt: member.lastReadAt ? member.lastReadAt.toISOString() : null,
      user: toPublicUser(member.user),
    })),
  };
}
