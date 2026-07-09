import {
  ConversationType,
  prisma,
  type Conversation,
  type ConversationMember,
  type User,
} from "@chat/database";

export type MemberWithUser = ConversationMember & { user: User };

export type ConversationWithMembers = Conversation & {
  members: MemberWithUser[];
};

const conversationWithMembersInclude = {
  members: {
    include: { user: true },
    orderBy: { joinedAt: "asc" as const },
  },
};

export class ConversationsRepository {
  async findByIdWithMembers(
    id: string,
  ): Promise<ConversationWithMembers | null> {
    return prisma.conversation.findUnique({
      where: { id },
      include: conversationWithMembersInclude,
    });
  }

  async findMembership(
    conversationId: string,
    userId: string,
  ): Promise<ConversationMember | null> {
    return prisma.conversationMember.findUnique({
      where: {
        conversationId_userId: { conversationId, userId },
      },
    });
  }

  /**
   * Existing DIRECT conversation that contains both users.
   * Used to keep DMs idempotent (no duplicate 1:1 threads).
   */
  async findDirectBetweenUsers(
    userIdA: string,
    userIdB: string,
  ): Promise<ConversationWithMembers | null> {
    return prisma.conversation.findFirst({
      where: {
        type: ConversationType.DIRECT,
        AND: [
          { members: { some: { userId: userIdA } } },
          { members: { some: { userId: userIdB } } },
        ],
      },
      include: conversationWithMembersInclude,
    });
  }

  async listForUser(userId: string): Promise<ConversationWithMembers[]> {
    return prisma.conversation.findMany({
      where: {
        members: { some: { userId } },
      },
      include: conversationWithMembersInclude,
      orderBy: { updatedAt: "desc" },
    });
  }

  async createDirect(params: {
    creatorId: string;
    otherUserId: string;
  }): Promise<ConversationWithMembers> {
    return prisma.conversation.create({
      data: {
        type: ConversationType.DIRECT,
        name: null,
        members: {
          create: [
            { userId: params.creatorId },
            { userId: params.otherUserId },
          ],
        },
      },
      include: conversationWithMembersInclude,
    });
  }

  async createGroup(params: {
    name: string;
    memberUserIds: string[];
  }): Promise<ConversationWithMembers> {
    return prisma.conversation.create({
      data: {
        type: ConversationType.GROUP,
        name: params.name,
        members: {
          create: params.memberUserIds.map((userId) => ({ userId })),
        },
      },
      include: conversationWithMembersInclude,
    });
  }
}

export const conversationsRepository = new ConversationsRepository();
