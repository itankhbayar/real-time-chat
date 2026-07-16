import type { Server } from "socket.io";
import {
  SocketEvent,
  socketMessageDeleteSchema,
  socketMessageEditSchema,
  socketMessageSendSchema,
  type MessageDto,
  type MessageHiddenDto,
  type SocketAck,
} from "@chat/shared";
// MessageHiddenDto lives in types/message
import { env } from "../config/env";
import { AppError } from "../utils/app-error";
import { logger } from "../utils/logger";
import { messagesService } from "../modules/messages/messages.service";
import { consumeRateLimit } from "../redis/rate-limit";
import type { AuthenticatedSocket } from "./types";
import { conversationRoom } from "./rooms";
import { emitMessageDeleted, emitMessageUpdated } from "./emitters";

type DeleteAckData =
  | { scope: "everyone"; message: MessageDto }
  | { scope: "me"; hidden: MessageHiddenDto };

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
        const message = await messagesService.send(
          socket.data.user.id,
          payload,
        );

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

        ack?.({ success: true, data: { message } });
      } catch (error) {
        ack?.(toMessageAckError(error));
      }
    },
  );

  socket.on(
    SocketEvent.MESSAGE_EDIT,
    async (
      raw: unknown,
      ack?: (response: SocketAck<{ message: MessageDto }>) => void,
    ) => {
      try {
        const payload = socketMessageEditSchema.parse(raw);
        const message = await messagesService.edit(
          socket.data.user.id,
          payload.messageId,
          { content: payload.content },
        );

        emitMessageUpdated(message);

        logger.debug(
          {
            action: "message.edit",
            userId: socket.data.user.id,
            messageId: message.id,
          },
          "message edited",
        );

        ack?.({ success: true, data: { message } });
      } catch (error) {
        ack?.(toMessageAckError(error));
      }
    },
  );

  socket.on(
    SocketEvent.MESSAGE_DELETE,
    async (
      raw: unknown,
      ack?: (response: SocketAck<DeleteAckData>) => void,
    ) => {
      try {
        const payload = socketMessageDeleteSchema.parse(raw);
        const result = await messagesService.delete(
          socket.data.user.id,
          payload.messageId,
          payload.scope,
        );

        if (result.scope === "everyone") {
          emitMessageDeleted(result.message);
          logger.debug(
            {
              action: "message.delete.everyone",
              userId: socket.data.user.id,
              messageId: result.message.id,
            },
            "message deleted for everyone",
          );
          ack?.({
            success: true,
            data: { scope: "everyone", message: result.message },
          });
          return;
        }

        logger.debug(
          {
            action: "message.delete.me",
            userId: socket.data.user.id,
            messageId: result.hidden.id,
          },
          "message hidden for user",
        );

        ack?.({
          success: true,
          data: { scope: "me", hidden: result.hidden },
        });
      } catch (error) {
        ack?.(toDeleteAckError(error));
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
    const issues = (error as { issues?: Array<{ message?: string }> }).issues;
    const detail = issues?.map((i) => i.message).filter(Boolean).join("; ");
    return {
      success: false,
      message: detail || "Invalid message payload",
      code: "VALIDATION_ERROR",
    };
  }

  return {
    success: false,
    message: "Failed to process message",
    code: "INTERNAL_ERROR",
  };
}

function toDeleteAckError(error: unknown): SocketAck<DeleteAckData> {
  const base = toMessageAckError(error);
  return {
    success: false,
    message: base.success === false ? base.message : "Failed to delete",
    code: base.success === false ? base.code : "INTERNAL_ERROR",
  };
}
