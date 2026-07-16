/**
 * REST API base (prefer same-origin Next rewrite for cookie auth).
 * Use a relative path so it works for localhost AND 127.0.0.1 without CORS/localStorage mismatch.
 */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "/backend";

/** Socket.io host (direct to Express — not via Next rewrite). */
export const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL?.replace(/\/$/, "") ??
  "http://localhost:4000";

export const AUTH_STORAGE_KEY = "chat.auth";

/** Resolve API-relative media paths (e.g. /uploads/…) for <img> / download links. */
export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${API_URL}${path}`;
}
