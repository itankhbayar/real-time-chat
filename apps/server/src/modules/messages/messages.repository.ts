import {
  prisma,
  type Message,
  type MessageType,
  type User,
} from "@chat/database";
import type { MessageCursor } from "../../utils/cursor";

export type MessageWithSender = Message & { sender: User };

const senderInclude = {
  sender: true,
} as const;

export class MessagesRepository {
  async create(params: {
    conversationId: string;
    senderId: string;
    content: string;
    type: MessageType;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    attachmentMime?: string | null;
    attachmentSize?: number | null;
  }): Promise<MessageWithSender> {
    return prisma.$transaction(async (tx) => {
      const message = await tx.message.create({
        data: {
          conversationId: params.conversationId,
          senderId: params.senderId,
          content: params.content,
          type: params.type,
          attachmentUrl: params.attachmentUrl ?? null,
          attachmentName: params.attachmentName ?? null,
          attachmentMime: params.attachmentMime ?? null,
          attachmentSize: params.attachmentSize ?? null,
        },
        include: senderInclude,
      });

      await tx.conversation.update({
        where: { id: params.conversationId },
        data: { updatedAt: new Date() },
      });

      return message;
    });
  }

  async findById(id: string): Promise<MessageWithSender | null> {
    return prisma.message.findUnique({
      where: { id },
      include: senderInclude,
    });
  }

  async updateContent(params: {
    id: string;
    content: string;
    editedAt: Date;
  }): Promise<MessageWithSender> {
    return prisma.message.update({
      where: { id: params.id },
      data: {
        content: params.content,
        editedAt: params.editedAt,
      },
      include: senderInclude,
    });
  }

  /**
   * Soft-delete for everyone: clear body + attachment, keep timeline tombstone.
   */
  async softDelete(params: {
    id: string;
    deletedAt: Date;
  }): Promise<MessageWithSender> {
    return prisma.message.update({
      where: { id: params.id },
      data: {
        deletedAt: params.deletedAt,
        content: "",
        type: "TEXT",
        attachmentUrl: null,
        attachmentName: null,
        attachmentMime: null,
        attachmentSize: null,
      },
      include: senderInclude,
    });
  }

  /** Hide message for one user only ("delete for me"). */
  async hideForUser(params: {
    messageId: string;
    userId: string;
  }): Promise<void> {
    await prisma.messageHide.upsert({
      where: {
        messageId_userId: {
          messageId: params.messageId,
          userId: params.userId,
        },
      },
      create: {
        messageId: params.messageId,
        userId: params.userId,
      },
      update: {},
    });
  }

  async findLatestInConversation(
    conversationId: string,
    /** When set, skip messages this user has hidden. */
    excludeHiddenForUserId?: string,
  ): Promise<MessageWithSender | null> {
    return prisma.message.findFirst({
      where: {
        conversationId,
        deletedAt: null,
        ...(excludeHiddenForUserId
          ? {
              hides: {
                none: { userId: excludeHiddenForUserId },
              },
            }
          : {}),
      },
      include: senderInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
  }

  /**
   * Case-insensitive search in message content and attachment names.
   * Scoped to one conversation or all conversations the viewer belongs to.
   */
  async search(params: {
    viewerId: string;
    query: string;
    limit: number;
    conversationId?: string;
  }): Promise<MessageWithSender[]> {
    const q = params.query.trim();
    if (!q) return [];

    return prisma.message.findMany({
      where: {
        deletedAt: null,
        hides: { none: { userId: params.viewerId } },
        ...(params.conversationId
          ? { conversationId: params.conversationId }
          : {
              conversation: {
                members: { some: { userId: params.viewerId } },
              },
            }),
        OR: [
          { content: { contains: q, mode: "insensitive" } },
          { attachmentName: { contains: q, mode: "insensitive" } },
        ],
      },
      include: senderInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: params.limit,
    });
  }

  /**
   * Newest-first keyset page for a viewer.
   * Excludes messages the viewer has hidden ("delete for me").
   */
  async listByConversation(params: {
    conversationId: string;
    limit: number;
    viewerId: string;
    cursor?: MessageCursor;
  }): Promise<MessageWithSender[]> {
    const take = params.limit + 1;
    const hiddenFilter = {
      hides: { none: { userId: params.viewerId } },
    };

    if (!params.cursor) {
      return prisma.message.findMany({
        where: {
          conversationId: params.conversationId,
          ...hiddenFilter,
        },
        include: senderInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
      });
    }

    const cursorDate = new Date(params.cursor.createdAt);

    return prisma.message.findMany({
      where: {
        conversationId: params.conversationId,
        ...hiddenFilter,
        OR: [
          { createdAt: { lt: cursorDate } },
          {
            createdAt: cursorDate,
            id: { lt: params.cursor.id },
          },
        ],
      },
      include: senderInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
    });
  }
}

export const messagesRepository = new MessagesRepository();
