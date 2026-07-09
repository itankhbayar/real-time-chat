import type { Server } from "socket.io";
import { SocketEvent, socketTypingSchema } from "@chat/shared";
import { conversationsRepository } from "../modules/conversations/conversations.repository";
import { env } from "../config/env";
import { typingService } from "../redis/typing";
import { consumeRateLimit } from "../redis/rate-limit";
import type { AuthenticatedSocket } from "./types";
import { conversationRoom } from "./rooms";

export function registerTypingHandlers(
  io: Server,
  socket: AuthenticatedSocket,
): void {
  socket.on(SocketEvent.TYPING_START, async (raw) => {
    try {
      const limited = await consumeRateLimit({
        key: `socket:typing:${socket.data.user.id}`,
        limit: env.RATE_LIMIT_TYPING_MAX,
        windowSec: env.RATE_LIMIT_TYPING_WINDOW_SEC,
      });
      if (!limited.allowed) {
        return;
      }

      const payload = socketTypingSchema.parse(raw);
      const allowed = await ensureMember(
        payload.conversationId,
        socket.data.user.id,
      );
      if (!allowed) {
        return;
      }

      await typingService.start(
        payload.conversationId,
        socket.data.user.id,
      );

      socket
        .to(conversationRoom(payload.conversationId))
        .emit(SocketEvent.TYPING_START_BROADCAST, {
          conversationId: payload.conversationId,
          userId: socket.data.user.id,
        });
    } catch {
      // Typing is best-effort
    }
  });

  socket.on(SocketEvent.TYPING_STOP, async (raw) => {
    try {
      const limited = await consumeRateLimit({
        key: `socket:typing:${socket.data.user.id}`,
        limit: env.RATE_LIMIT_TYPING_MAX,
        windowSec: env.RATE_LIMIT_TYPING_WINDOW_SEC,
      });
      if (!limited.allowed) {
        return;
      }

      const payload = socketTypingSchema.parse(raw);
      const allowed = await ensureMember(
        payload.conversationId,
        socket.data.user.id,
      );
      if (!allowed) {
        return;
      }

      await typingService.stop(
        payload.conversationId,
        socket.data.user.id,
      );

      socket
        .to(conversationRoom(payload.conversationId))
        .emit(SocketEvent.TYPING_STOP_BROADCAST, {
          conversationId: payload.conversationId,
          userId: socket.data.user.id,
        });
    } catch {
      // best-effort
    }
  });
}

export async function clearTypingOnDisconnect(
  io: Server,
  socket: AuthenticatedSocket,
): Promise<void> {
  try {
    const conversationIds = await typingService.clearUser(socket.data.user.id);

    for (const conversationId of conversationIds) {
      io.to(conversationRoom(conversationId)).emit(
        SocketEvent.TYPING_STOP_BROADCAST,
        {
          conversationId,
          userId: socket.data.user.id,
        },
      );
    }
  } catch (error) {
    // logged by caller path if needed
    void error;
  }
}

async function ensureMember(
  conversationId: string,
  userId: string,
): Promise<boolean> {
  const membership = await conversationsRepository.findMembership(
    conversationId,
    userId,
  );
  return membership !== null;
}
