import type { ExtendedError, Socket } from "socket.io";
import { verifyAccessToken } from "../utils/jwt";
import type { SocketUser } from "./types";

/**
 * Socket.io auth middleware.
 * Token from handshake.auth.token or Authorization: Bearer <token>.
 * Rejects the handshake if the access JWT is missing/invalid.
 */
export function socketAuthMiddleware(
  socket: Socket,
  next: (err?: ExtendedError) => void,
): void {
  try {
    const token = extractToken(socket);
    if (!token) {
      next(new Error("UNAUTHORIZED"));
      return;
    }

    const payload = verifyAccessToken(token);
    const user: SocketUser = {
      id: payload.sub,
      email: payload.email,
    };

    socket.data.user = user;
    next();
  } catch {
    next(new Error("UNAUTHORIZED"));
  }
}

function extractToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === "string" && authToken.trim().length > 0) {
    return authToken.trim();
  }

  const header = socket.handshake.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    const token = header.slice("Bearer ".length).trim();
    return token.length > 0 ? token : null;
  }

  return null;
}
