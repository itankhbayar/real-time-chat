import type {
  ConversationDto,
  CreateDirectConversationInput,
  CreateGroupConversationInput,
} from "@chat/shared";
import { AppError } from "../../utils/app-error";
import { toConversationDto } from "../../utils/conversation-mapper";
import { usersRepository } from "../users/users.repository";
import {
  conversationsRepository,
  type ConversationsRepository,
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
      return toConversationDto(existing);
    }

    const created = await this.repo.createDirect({
      creatorId: currentUserId,
      otherUserId: input.userId,
    });
    return toConversationDto(created);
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

    return toConversationDto(created);
  }

  async listForUser(userId: string): Promise<ConversationDto[]> {
    const conversations = await this.repo.listForUser(userId);
    return conversations.map(toConversationDto);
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

    return toConversationDto(conversation);
  }
}

export const conversationsService = new ConversationsService();
