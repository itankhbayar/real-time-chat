import type { Message, User } from "@chat/database";
import type { MessageDto } from "@chat/shared";
import { toPublicUser } from "./user-mapper";

type MessageWithSender = Message & { sender: User };

export function toMessageDto(message: MessageWithSender): MessageDto {
  const deleted = Boolean(message.deletedAt);

  return {
    id: message.id,
    conversationId: message.conversationId,
    // Hide body for soft-deleted messages for everyone.
    content: deleted ? "" : message.content,
    type: deleted ? "TEXT" : message.type,
    attachmentUrl: deleted ? null : message.attachmentUrl,
    attachmentName: deleted ? null : message.attachmentName,
    attachmentMime: deleted ? null : message.attachmentMime,
    attachmentSize: deleted ? null : message.attachmentSize,
    editedAt: message.editedAt ? message.editedAt.toISOString() : null,
    deletedAt: message.deletedAt ? message.deletedAt.toISOString() : null,
    createdAt: message.createdAt.toISOString(),
    sender: toPublicUser(message.sender),
  };
}
