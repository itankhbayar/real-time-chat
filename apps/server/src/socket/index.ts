import type { Server, Socket } from "socket.io";
import { socketAuthMiddleware } from "./auth";
import {
  joinUserConversationRooms,
  registerConversationHandlers,
} from "./conversation";
import { setSocketServer } from "./io";
import { registerMessageHandlers } from "./message";
import { registerReadHandlers } from "./read";
import {
  clearTypingOnDisconnect,
  registerTypingHandlers,
} from "./typing";
import {
  handlePresenceConnect,
  handlePresenceDisconnect,
} from "./presence";
import type { AuthenticatedSocket } from "./types";
import { logger } from "../utils/logger";

/**
 * Wire Socket.io: auth middleware, connection lifecycle, event handlers.
 * Business logic stays in services; this layer only validates, authorizes, emits.
 */
export function registerSocketServer(io: Server): void {
  setSocketServer(io);

  io.use(socketAuthMiddleware);

  io.on("connection", (socket: Socket) => {
    const authed = socket as AuthenticatedSocket;

    if (!authed.data.user) {
      authed.disconnect(true);
      return;
    }

    void onConnection(io, authed);
  });
}

async function onConnection(
  io: Server,
  socket: AuthenticatedSocket,
): Promise<void> {
  logger.info(
    {
      action: "socket.connect",
      userId: socket.data.user.id,
      socketId: socket.id,
    },
    "socket connected",
  );

  try {
    await joinUserConversationRooms(socket);
    await handlePresenceConnect(io, socket);
  } catch (error) {
    logger.error(
      { err: error, userId: socket.data.user.id, socketId: socket.id },
      "socket connection setup failed",
    );
    socket.disconnect(true);
    return;
  }

  registerConversationHandlers(socket);
  registerMessageHandlers(io, socket);
  registerReadHandlers(io, socket);
  registerTypingHandlers(io, socket);

  socket.on("disconnect", (reason) => {
    void onDisconnect(io, socket, reason);
  });
}

async function onDisconnect(
  io: Server,
  socket: AuthenticatedSocket,
  reason: string,
): Promise<void> {
  logger.info(
    {
      action: "socket.disconnect",
      userId: socket.data.user.id,
      socketId: socket.id,
      reason,
    },
    "socket disconnected",
  );

  await clearTypingOnDisconnect(io, socket);
  await handlePresenceDisconnect(io, socket);
}
