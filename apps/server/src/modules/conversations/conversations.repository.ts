import {
  ConversationType,
  prisma,
  type Conversation,
  type ConversationMember,
  type Message,
  type User,
} from "@chat/database";

export type MemberWithUser = ConversationMember & { user: User };

export type MessageWithSender = Message & { sender: User };

export type ConversationWithMembers = Conversation & {
  members: MemberWithUser[];
  /** Newest message first; length 0 or 1 when included for list/detail. */
  messages?: MessageWithSender[];
};

const conversationWithMembersInclude = {
  members: {
    include: { user: true },
    orderBy: { joinedAt: "asc" as const },
  },
  messages: {
    where: { deletedAt: null },
    take: 1,
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
    include: { sender: true },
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
      include: {
        members: conversationWithMembersInclude.members,
        messages: {
          where: {
            deletedAt: null,
            // "Delete for me" — don't show as last message for this viewer.
            hides: { none: { userId } },
          },
          take: 1,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          include: { sender: true },
        },
      },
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

  /**
   * Advance lastReadAt only forward. Returns the membership after update
   * (or current row if the provided time would move the cursor backward).
   */
  async advanceLastReadAt(params: {
    conversationId: string;
    userId: string;
    readAt: Date;
  }): Promise<ConversationMember | null> {
    const membership = await this.findMembership(
      params.conversationId,
      params.userId,
    );
    if (!membership) {
      return null;
    }

    if (
      membership.lastReadAt &&
      membership.lastReadAt.getTime() >= params.readAt.getTime()
    ) {
      return membership;
    }

    return prisma.conversationMember.update({
      where: {
        conversationId_userId: {
          conversationId: params.conversationId,
          userId: params.userId,
        },
      },
      data: { lastReadAt: params.readAt },
    });
  }

  /**
   * Unread counts for many conversations for one viewer.
   * Unread = messages from others with createdAt > lastReadAt (or all if null).
   */
  async countUnreadByConversation(
    userId: string,
    conversationIds: string[],
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (conversationIds.length === 0) {
      return result;
    }

    for (const id of conversationIds) {
      result.set(id, 0);
    }

    const memberships = await prisma.conversationMember.findMany({
      where: {
        userId,
        conversationId: { in: conversationIds },
      },
      select: {
        conversationId: true,
        lastReadAt: true,
      },
    });

    // Parallel per-conversation counts — fine for typical list sizes (<< 100).
    await Promise.all(
      memberships.map(async (m) => {
        const count = await prisma.message.count({
          where: {
            conversationId: m.conversationId,
            senderId: { not: userId },
            ...(m.lastReadAt
              ? { createdAt: { gt: m.lastReadAt } }
              : {}),
          },
        });
        result.set(m.conversationId, count);
      }),
    );

    return result;
  }
}

export const conversationsRepository = new ConversationsRepository();
