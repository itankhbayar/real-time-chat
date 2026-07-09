/** REST API base (prefer Next rewrite for cookie auth). */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:3000/backend";

/** Socket.io host (direct to Express — not via Next rewrite). */
export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL?.replace(/\/$/, "") ??
  "http://localhost:4000";

export const AUTH_STORAGE_KEY = "chat.auth";
