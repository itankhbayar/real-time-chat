import { SocketEvent, socketConversationSchema } from "@chat/shared";
import { conversationsRepository } from "../modules/conversations/conversations.repository";
import type { AuthenticatedSocket } from "./types";
import { conversationRoom } from "./rooms";

/**
 * Auto-join every conversation the user belongs to (membership-driven rooms).
 */
export async function joinUserConversationRooms(
  socket: AuthenticatedSocket,
): Promise<void> {
  const conversations = await conversationsRepository.listForUser(
    socket.data.user.id,
  );

  for (const conversation of conversations) {
    await socket.join(conversationRoom(conversation.id));
  }
}

export function registerConversationHandlers(
  socket: AuthenticatedSocket,
): void {
  socket.on(SocketEvent.CONVERSATION_JOIN, async (raw, ack) => {
    try {
      const payload = socketConversationSchema.parse(raw);
      const membership = await conversationsRepository.findMembership(
        payload.conversationId,
        socket.data.user.id,
      );

      if (!membership) {
        ack?.({
          success: false,
          message: "You are not a member of this conversation",
          code: "FORBIDDEN",
        });
        return;
      }

      await socket.join(conversationRoom(payload.conversationId));
      ack?.({
        success: true,
        data: { conversationId: payload.conversationId },
      });
    } catch (error) {
      ack?.(toAckError(error));
    }
  });

  socket.on(SocketEvent.CONVERSATION_LEAVE, async (raw, ack) => {
    try {
      const payload = socketConversationSchema.parse(raw);
      await socket.leave(conversationRoom(payload.conversationId));
      ack?.({
        success: true,
        data: { conversationId: payload.conversationId },
      });
    } catch (error) {
      ack?.(toAckError(error));
    }
  });
}

function toAckError(error: unknown): {
  success: false;
  message: string;
  code: string;
} {
  if (error && typeof error === "object" && "issues" in error) {
    return {
      success: false,
      message: "Invalid payload",
      code: "VALIDATION_ERROR",
    };
  }

  return {
    success: false,
    message: error instanceof Error ? error.message : "Socket error",
    code: "INTERNAL_ERROR",
  };
}
