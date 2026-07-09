import { prisma, type Message, type User } from "@chat/database";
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
  }): Promise<MessageWithSender> {
    return prisma.$transaction(async (tx) => {
      const message = await tx.message.create({
        data: {
          conversationId: params.conversationId,
          senderId: params.senderId,
          content: params.content,
        },
        include: senderInclude,
      });

      // Bump conversation so list endpoints order by latest activity.
      await tx.conversation.update({
        where: { id: params.conversationId },
        data: { updatedAt: new Date() },
      });

      return message;
    });
  }

  /**
   * Newest-first keyset page.
   * Fetches limit+1 rows to detect `hasMore` without a separate count query.
   */
  async listByConversation(params: {
    conversationId: string;
    limit: number;
    cursor?: MessageCursor;
  }): Promise<MessageWithSender[]> {
    const take = params.limit + 1;

    if (!params.cursor) {
      return prisma.message.findMany({
        where: { conversationId: params.conversationId },
        include: senderInclude,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
      });
    }

    const cursorDate = new Date(params.cursor.createdAt);

    return prisma.message.findMany({
      where: {
        conversationId: params.conversationId,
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
