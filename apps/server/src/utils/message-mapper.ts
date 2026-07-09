import type { Message, User } from "@chat/database";
import type { MessageDto } from "@chat/shared";
import { toPublicUser } from "./user-mapper";

type MessageWithSender = Message & { sender: User };

export function toMessageDto(message: MessageWithSender): MessageDto {
  return {
    id: message.id,
    conversationId: message.conversationId,
    content: message.content,
    createdAt: message.createdAt.toISOString(),
    sender: toPublicUser(message.sender),
  };
}
