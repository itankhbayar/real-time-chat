import type { PublicUser } from "@chat/shared";
import { AUTH_STORAGE_KEY } from "./config";

/**
 * Client session storage — access token only (short-lived).
 * Refresh token lives in an httpOnly cookie (not readable here).
 */
export type StoredAuth = {
  accessToken: string;
  user: PublicUser;
};

export function readStoredAuth(): StoredAuth | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAuth & { refreshToken?: string };
    if (!parsed.accessToken || !parsed.user?.id) return null;
    return {
      accessToken: parsed.accessToken,
      user: parsed.user,
    };
  } catch {
    return null;
  }
}

export function writeStoredAuth(auth: StoredAuth): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      accessToken: auth.accessToken,
      user: auth.user,
    }),
  );
}

export function clearStoredAuth(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

/** Read double-submit CSRF cookie set by the API. */
export function readCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith("chat_csrf="));
  if (!match) return null;
  return decodeURIComponent(match.split("=").slice(1).join("="));
}
