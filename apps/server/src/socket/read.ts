import type { Server } from "socket.io";
import {
  SocketEvent,
  socketConversationReadSchema,
  type ConversationReadDto,
  type SocketAck,
} from "@chat/shared";
import { AppError } from "../utils/app-error";
import { logger } from "../utils/logger";
import { conversationsService } from "../modules/conversations/conversations.service";
import { emitConversationReadUpdate } from "./emitters";
import type { AuthenticatedSocket } from "./types";

/**
 * Client marks a conversation as read while viewing it.
 * Business logic lives in ConversationsService.
 */
export function registerReadHandlers(
  _io: Server,
  socket: AuthenticatedSocket,
): void {
  socket.on(
    SocketEvent.CONVERSATION_READ,
    async (
      raw: unknown,
      ack?: (response: SocketAck<{ read: ConversationReadDto }>) => void,
    ) => {
      try {
        const payload = socketConversationReadSchema.parse(raw);
        const read = await conversationsService.markRead(
          payload.conversationId,
          socket.data.user.id,
          {},
        );

        emitConversationReadUpdate(read);

        logger.debug(
          {
            action: "conversation.read",
            userId: socket.data.user.id,
            conversationId: read.conversationId,
            lastReadAt: read.lastReadAt,
          },
          "conversation marked read",
        );

        ack?.({ success: true, data: { read } });
      } catch (error) {
        ack?.(toReadAckError(error));
      }
    },
  );
}

function toReadAckError(
  error: unknown,
): SocketAck<{ read: ConversationReadDto }> {
  if (error instanceof AppError) {
    return {
      success: false,
      message: error.message,
      code: String(error.code),
    };
  }

  if (error && typeof error === "object" && "issues" in error) {
    return {
      success: false,
      message: "Invalid read payload",
      code: "VALIDATION_ERROR",
    };
  }

  return {
    success: false,
    message: "Failed to mark conversation read",
    code: "INTERNAL_ERROR",
  };
}
