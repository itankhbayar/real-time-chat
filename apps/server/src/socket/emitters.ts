import type { MessageDto } from "@chat/shared";
import { SocketEvent } from "@chat/shared";
import { tryGetSocketServer } from "./io";
import { conversationRoom } from "./rooms";

/**
 * Broadcast a persisted message to its conversation room.
 * No-op if sockets are not initialized (e.g. isolated tests).
 */
export function emitNewMessage(message: MessageDto): void {
  const io = tryGetSocketServer();
  if (!io) {
    return;
  }

  io.to(conversationRoom(message.conversationId)).emit(
    SocketEvent.MESSAGE_NEW,
    message,
  );
}
