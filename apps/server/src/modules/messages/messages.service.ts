import type {
  CreateMessageInput,
  ListMessagesQuery,
  MessageDto,
  MessageListDto,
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

export class MessagesService {
  constructor(private readonly repo: MessagesRepository = messagesRepository) {}

  /**
   * Persist a message after membership check.
   * Callers (HTTP or socket) own emitting `message:new` after this returns.
   */
  async send(
    senderId: string,
    input: CreateMessageInput,
  ): Promise<MessageDto> {
    await this.assertMembership(input.conversationId, senderId);

    const message = await this.repo.create({
      conversationId: input.conversationId,
      senderId,
      content: input.content,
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

  private async assertMembership(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    const membership = await conversationsRepository.findMembership(
      conversationId,
      userId,
    );

    if (!membership) {
      // Hide existence of foreign conversations.
      throw AppError.forbidden("You are not a member of this conversation");
    }
  }
}

export const messagesService = new MessagesService();
