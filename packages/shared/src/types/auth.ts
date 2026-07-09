import type { PublicUser } from "./user";

export interface AuthTokens {
  accessToken: string;
  /**
   * Only present for non-browser/test clients.
   * Browser clients receive refresh via httpOnly cookie (not readable by JS).
   */
  refreshToken?: string;
  /** Access token lifetime in seconds (helps clients schedule refresh). */
  expiresIn: number;
}

export interface AuthResult {
  user: PublicUser;
  tokens: AuthTokens;
}

export interface JwtAccessPayload {
  sub: string;
  email: string;
  type: "access";
}

export interface JwtRefreshPayload {
  sub: string;
  type: "refresh";
  /** Refresh token row id — enables server-side revocation. */
  jti: string;
}
