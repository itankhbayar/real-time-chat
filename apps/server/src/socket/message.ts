import type { Server } from "socket.io";
import {
  SocketEvent,
  socketMessageSendSchema,
  type MessageDto,
  type SocketAck,
} from "@chat/shared";
import { env } from "../config/env";
import { AppError } from "../utils/app-error";
import { logger } from "../utils/logger";
import { messagesService } from "../modules/messages/messages.service";
import { consumeRateLimit } from "../redis/rate-limit";
import type { AuthenticatedSocket } from "./types";
import { conversationRoom } from "./rooms";

export function registerMessageHandlers(
  io: Server,
  socket: AuthenticatedSocket,
): void {
  socket.on(
    SocketEvent.MESSAGE_SEND,
    async (
      raw: unknown,
      ack?: (response: SocketAck<{ message: MessageDto }>) => void,
    ) => {
      try {
        const limited = await consumeRateLimit({
          key: `socket:message:${socket.data.user.id}`,
          limit: env.RATE_LIMIT_MESSAGE_MAX,
          windowSec: env.RATE_LIMIT_MESSAGE_WINDOW_SEC,
        });
        if (!limited.allowed) {
          ack?.({
            success: false,
            message: "Too many messages. Please slow down.",
            code: "RATE_LIMITED",
          });
          return;
        }

        const payload = socketMessageSendSchema.parse(raw);

        // 1) Auth already on socket.data.user
        // 2–3) Membership check + PostgreSQL persist inside service
        const message = await messagesService.send(
          socket.data.user.id,
          payload,
        );

        // 4) Emit only after successful persistence
        io.to(conversationRoom(message.conversationId)).emit(
          SocketEvent.MESSAGE_NEW,
          message,
        );

        logger.debug(
          {
            action: "message.send",
            userId: socket.data.user.id,
            conversationId: message.conversationId,
            messageId: message.id,
          },
          "message sent",
        );

        // 5) Ack to sender
        ack?.({ success: true, data: { message } });
      } catch (error) {
        ack?.(toMessageAckError(error));
      }
    },
  );
}

function toMessageAckError(
  error: unknown,
): SocketAck<{ message: MessageDto }> {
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
      message: "Invalid message payload",
      code: "VALIDATION_ERROR",
    };
  }

  return {
    success: false,
    message: "Failed to send message",
    code: "INTERNAL_ERROR",
  };
}
