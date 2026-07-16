import type {
  CreateMessageInput,
  DeleteMessageScope,
  ListMessagesQuery,
  MessageDto,
  MessageHiddenDto,
  MessageListDto,
  MessageSearchDto,
  SearchMessagesQuery,
  UpdateMessageInput,
} from "@chat/shared";
import { AppError } from "../../utils/app-error";
import {
  decodeMessageCursor,
  encodeMessageCursor,
} from "../../utils/cursor";
import { toMessageDto } from "../../utils/message-mapper";
import { conversationsRepository } from "../conversations/conversations.repository";
import {
  messagesRepository,
  type MessagesRepository,
} from "./messages.repository";

export type DeleteMessageResult =
  | { scope: "everyone"; message: MessageDto }
  | { scope: "me"; hidden: MessageHiddenDto };

export class MessagesService {
  constructor(private readonly repo: MessagesRepository = messagesRepository) {}

  async send(
    senderId: string,
    input: CreateMessageInput,
  ): Promise<MessageDto> {
    await this.assertMembership(input.conversationId, senderId);

    const content = input.content?.trim() ?? "";
    const hasAttachment = Boolean(input.attachmentUrl?.trim());
    const type = hasAttachment
      ? input.type === "IMAGE" || input.type === "FILE"
        ? input.type
        : "FILE"
      : "TEXT";

    const message = await this.repo.create({
      conversationId: input.conversationId,
      senderId,
      content,
      type,
      attachmentUrl: hasAttachment ? input.attachmentUrl : null,
      attachmentName: hasAttachment ? input.attachmentName : null,
      attachmentMime: hasAttachment ? input.attachmentMime : null,
      attachmentSize: hasAttachment ? input.attachmentSize : null,
    });

    return toMessageDto(message);
  }

  async listForConversation(
    conversationId: string,
    userId: string,
    query: ListMessagesQuery,
  ): Promise<MessageListDto> {
    await this.assertMembership(conversationId, userId);

    let cursor;
    if (query.cursor) {
      try {
        cursor = decodeMessageCursor(query.cursor);
      } catch {
        throw AppError.validation("Invalid pagination cursor");
      }
    }

    const rows = await this.repo.listByConversation({
      conversationId,
      limit: query.limit,
      viewerId: userId,
      ...(cursor ? { cursor } : {}),
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const last = page[page.length - 1];

    return {
      messages: page.map(toMessageDto),
      nextCursor: hasMore && last
        ? encodeMessageCursor({
            createdAt: last.createdAt.toISOString(),
            id: last.id,
          })
        : null,
      hasMore,
    };
  }

  /**
   * Search message content / file names. Scoped to a conversation when provided.
   */
  async search(
    userId: string,
    query: SearchMessagesQuery,
  ): Promise<MessageSearchDto> {
    if (query.conversationId) {
      await this.assertMembership(query.conversationId, userId);
    }

    const rows = await this.repo.search({
      viewerId: userId,
      query: query.q,
      limit: query.limit,
      ...(query.conversationId
        ? { conversationId: query.conversationId }
        : {}),
    });

    return {
      query: query.q,
      messages: rows.map(toMessageDto),
    };
  }

  async edit(
    userId: string,
    messageId: string,
    input: UpdateMessageInput,
  ): Promise<MessageDto> {
    const existing = await this.repo.findById(messageId);
    if (!existing) {
      throw AppError.notFound("Message not found");
    }

    if (existing.senderId !== userId) {
      throw AppError.forbidden("You can only edit your own messages");
    }

    if (existing.deletedAt) {
      throw AppError.validation("Cannot edit a deleted message");
    }

    const content = input.content.trim();
    if (!content) {
      throw AppError.validation("Message content is required");
    }

    const updated = await this.repo.updateContent({
      id: messageId,
      content,
      editedAt: new Date(),
    });

    return toMessageDto(updated);
  }

  /**
   * Delete for everyone (sender only) or hide for me (any conversation member).
   */
  async delete(
    userId: string,
    messageId: string,
    scope: DeleteMessageScope,
  ): Promise<DeleteMessageResult> {
    const existing = await this.repo.findById(messageId);
    if (!existing) {
      throw AppError.notFound("Message not found");
    }

    await this.assertMembership(existing.conversationId, userId);

    if (scope === "me") {
      await this.repo.hideForUser({ messageId, userId });
      return {
        scope: "me",
        hidden: {
          id: messageId,
          conversationId: existing.conversationId,
          scope: "me",
        },
      };
    }

    // everyone
    if (existing.senderId !== userId) {
      throw AppError.forbidden(
        "Only the sender can delete a message for everyone",
      );
    }

    if (existing.deletedAt) {
      return { scope: "everyone", message: toMessageDto(existing) };
    }

    const updated = await this.repo.softDelete({
      id: messageId,
      deletedAt: new Date(),
    });

    return { scope: "everyone", message: toMessageDto(updated) };
  }

  async getLatestForConversation(
    conversationId: string,
    viewerId?: string,
  ): Promise<MessageDto | null> {
    const latest = await this.repo.findLatestInConversation(
      conversationId,
      viewerId,
    );
    return latest ? toMessageDto(latest) : null;
  }

  private async assertMembership(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    const membership = await conversationsRepository.findMembership(
      conversationId,
      userId,
    );

    if (!membership) {
      throw AppError.forbidden("You are not a member of this conversation");
    }
  }
}

export const messagesService = new MessagesService();
