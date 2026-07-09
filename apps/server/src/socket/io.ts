import type { Server } from "socket.io";

let io: Server | null = null;

export function setSocketServer(server: Server): void {
  io = server;
}

export function getSocketServer(): Server {
  if (!io) {
    throw new Error("Socket.io server has not been initialized");
  }
  return io;
}

/** Safe emit helper for HTTP paths that may run before sockets are ready. */
export function tryGetSocketServer(): Server | null {
  return io;
}
