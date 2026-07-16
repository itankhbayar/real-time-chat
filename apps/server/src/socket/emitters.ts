import type {
  ConversationReadDto,
  MessageDto,
  SocketConversationReadBroadcast,
  SocketMessageDeletedBroadcast,
} from "@chat/shared";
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

export function emitMessageUpdated(message: MessageDto): void {
  const io = tryGetSocketServer();
  if (!io) {
    return;
  }

  io.to(conversationRoom(message.conversationId)).emit(
    SocketEvent.MESSAGE_UPDATED,
    message,
  );
}

export function emitMessageDeleted(message: MessageDto): void {
  const io = tryGetSocketServer();
  if (!io) {
    return;
  }

  // Full DTO (tombstone) + thin payload for simple clients.
  io.to(conversationRoom(message.conversationId)).emit(
    SocketEvent.MESSAGE_UPDATED,
    message,
  );

  const payload: SocketMessageDeletedBroadcast = {
    id: message.id,
    conversationId: message.conversationId,
    deletedAt: message.deletedAt ?? new Date().toISOString(),
    scope: "everyone",
  };

  io.to(conversationRoom(message.conversationId)).emit(
    SocketEvent.MESSAGE_DELETED,
    payload,
  );
}

/** Broadcast that a member advanced their read cursor. */
export function emitConversationReadUpdate(read: ConversationReadDto): void {
  const io = tryGetSocketServer();
  if (!io) {
    return;
  }

  const payload: SocketConversationReadBroadcast = {
    conversationId: read.conversationId,
    userId: read.userId,
    lastReadAt: read.lastReadAt,
  };

  io.to(conversationRoom(read.conversationId)).emit(
    SocketEvent.CONVERSATION_READ_UPDATE,
    payload,
  );
}
