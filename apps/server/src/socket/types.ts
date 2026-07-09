import type { Server, Socket } from "socket.io";

export type SocketUser = {
  id: string;
  email: string;
};

/**
 * Augment Socket.data so handlers can read the authenticated user safely.
 */
export type AuthenticatedSocket = Socket & {
  data: {
    user: SocketUser;
  };
};

export type AppSocketServer = Server;
