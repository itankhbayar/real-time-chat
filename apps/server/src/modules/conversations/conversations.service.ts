import type {
  ConversationDto,
  ConversationReadDto,
  CreateDirectConversationInput,
  CreateGroupConversationInput,
  MarkConversationReadInput,
} from "@chat/shared";
import { AppError } from "../../utils/app-error";
import { toConversationDto } from "../../utils/conversation-mapper";
import { usersRepository } from "../users/users.repository";
import {
  conversationsRepository,
  type ConversationsRepository,
  type ConversationWithMembers,
} from "./conversations.repository";

export class ConversationsService {
  constructor(
    private readonly repo: ConversationsRepository = conversationsRepository,
  ) {}

  async createDirect(
    currentUserId: string,
    input: CreateDirectConversationInput,
  ): Promise<ConversationDto> {
    if (input.userId === currentUserId) {
      throw AppError.validation("Cannot create a direct conversation with yourself");
    }

    const otherUser = await usersRepository.findById(input.userId);
    if (!otherUser) {
      throw AppError.notFound("User not found");
    }

    const existing = await this.repo.findDirectBetweenUsers(
      currentUserId,
      input.userId,
    );
    if (existing) {
      return this.toDtoWithUnread(existing, currentUserId);
    }

    const created = await this.repo.createDirect({
      creatorId: currentUserId,
      otherUserId: input.userId,
    });
    return this.toDtoWithUnread(created, currentUserId);
  }

  async createGroup(
    currentUserId: string,
    input: CreateGroupConversationInput,
  ): Promise<ConversationDto> {
    // Dedupe while preserving order; always include the creator.
    const uniqueOtherIds = [...new Set(input.memberIds)].filter(
      (id) => id !== currentUserId,
    );

    if (uniqueOtherIds.length === 0) {
      throw AppError.validation("At least one other member is required");
    }

    const foundUsers = await usersRepository.findManyByIds(uniqueOtherIds);
    if (foundUsers.length !== uniqueOtherIds.length) {
      throw AppError.validation("One or more member ids are invalid");
    }

    const memberUserIds = [currentUserId, ...uniqueOtherIds];
    const created = await this.repo.createGroup({
      name: input.name,
      memberUserIds,
    });
    return this.toDtoWithUnread(created, currentUserId);
  }

  async listForUser(userId: string): Promise<ConversationDto[]> {
    const conversations = await this.repo.listForUser(userId);
    const unreadMap = await this.repo.countUnreadByConversation(
      userId,
      conversations.map((c) => c.id),
    );

    return conversations.map((c) =>
      toConversationDto(c, unreadMap.get(c.id) ?? 0),
    );
  }

  async getByIdForUser(
    conversationId: string,
    userId: string,
  ): Promise<ConversationDto> {
    const conversation = await this.repo.findByIdWithMembers(conversationId);
    if (!conversation) {
      throw AppError.notFound("Conversation not found");
    }

    const membership = await this.repo.findMembership(conversationId, userId);
    if (!membership) {
      // Do not leak existence of conversations the user is not in.
      throw AppError.forbidden("You are not a member of this conversation");
    }

    return this.toDtoWithUnread(conversation, userId);
  }

  /**
   * Mark conversation read for the user. Only advances lastReadAt.
   * Callers emit socket `conversation:read_update` after this returns.
   */
  async markRead(
    conversationId: string,
    userId: string,
    input: MarkConversationReadInput = {},
  ): Promise<ConversationReadDto> {
    const membership = await this.repo.findMembership(conversationId, userId);
    if (!membership) {
      throw AppError.forbidden("You are not a member of this conversation");
    }

    const readAt = input.readAt ? new Date(input.readAt) : new Date();
    if (Number.isNaN(readAt.getTime())) {
      throw AppError.validation("Invalid readAt timestamp");
    }

    const updated = await this.repo.advanceLastReadAt({
      conversationId,
      userId,
      readAt,
    });

    if (!updated) {
      throw AppError.forbidden("You are not a member of this conversation");
    }

    return {
      conversationId,
      userId,
      lastReadAt: (updated.lastReadAt ?? readAt).toISOString(),
    };
  }

  private async toDtoWithUnread(
    conversation: ConversationWithMembers,
    viewerId: string,
  ): Promise<ConversationDto> {
    const unreadMap = await this.repo.countUnreadByConversation(viewerId, [
      conversation.id,
    ]);
    return toConversationDto(conversation, unreadMap.get(conversation.id) ?? 0);
  }
}

export const conversationsService = new ConversationsService();
