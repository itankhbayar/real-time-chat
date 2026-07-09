import type { Server } from "socket.io";
import { SocketEvent } from "@chat/shared";
import { conversationsRepository } from "../modules/conversations/conversations.repository";
import { presenceService } from "../redis/presence";
import type { AuthenticatedSocket } from "./types";
import { conversationRoom } from "./rooms";

/**
 * Cluster-safe multi-tab presence via Redis.
 * Emit user:online only on first socket, user:offline on last disconnect.
 * Broadcasts into shared conversation rooms (Redis adapter fans out).
 */
export async function handlePresenceConnect(
  io: Server,
  socket: AuthenticatedSocket,
): Promise<void> {
  const { wentOnline } = await presenceService.addSocket(
    socket.data.user.id,
    socket.id,
  );

  if (!wentOnline) {
    return;
  }

  await broadcastPresence(
    io,
    socket.data.user.id,
    SocketEvent.USER_ONLINE,
  );
}

export async function handlePresenceDisconnect(
  io: Server,
  socket: AuthenticatedSocket,
): Promise<void> {
  const { wentOffline } = await presenceService.removeSocket(
    socket.data.user.id,
    socket.id,
  );

  if (!wentOffline) {
    return;
  }

  await broadcastPresence(
    io,
    socket.data.user.id,
    SocketEvent.USER_OFFLINE,
  );
}

async function broadcastPresence(
  io: Server,
  userId: string,
  event: typeof SocketEvent.USER_ONLINE | typeof SocketEvent.USER_OFFLINE,
): Promise<void> {
  const conversations = await conversationsRepository.listForUser(userId);

  for (const conversation of conversations) {
    // Adapter ensures subscribers on other instances receive this emit.
    io.to(conversationRoom(conversation.id)).emit(event, { userId });
  }
}
