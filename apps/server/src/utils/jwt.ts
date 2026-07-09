import jwt from "jsonwebtoken";
import type { JwtAccessPayload, JwtRefreshPayload } from "@chat/shared";
import { env } from "../config/env";

function parseDurationToSeconds(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) {
    // Fallback: treat as seconds if numeric
    const asNumber = Number(duration);
    if (!Number.isNaN(asNumber) && asNumber > 0) {
      return asNumber;
    }
    return 900; // 15 minutes
  }

  const value = Number(match[1]);
  const unit = match[2];

  switch (unit) {
    case "s":
      return value;
    case "m":
      return value * 60;
    case "h":
      return value * 60 * 60;
    case "d":
      return value * 60 * 60 * 24;
    default:
      return 900;
  }
}

export function getAccessTokenExpiresInSeconds(): number {
  return parseDurationToSeconds(env.JWT_ACCESS_EXPIRES_IN);
}

export function getRefreshTokenExpiresInSeconds(): number {
  return parseDurationToSeconds(env.JWT_REFRESH_EXPIRES_IN);
}

export function signAccessToken(
  payload: Omit<JwtAccessPayload, "type">,
): string {
  const body: JwtAccessPayload = { ...payload, type: "access" };
  return jwt.sign(body, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  } as jwt.SignOptions);
}

export function signRefreshToken(
  payload: Omit<JwtRefreshPayload, "type">,
): string {
  const body: JwtRefreshPayload = { ...payload, type: "refresh" };
  return jwt.sign(body, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
  } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): JwtAccessPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    !("sub" in decoded) ||
    !("email" in decoded) ||
    !("type" in decoded) ||
    decoded.type !== "access"
  ) {
    throw new Error("Invalid access token payload");
  }

  return decoded as JwtAccessPayload;
}

export function verifyRefreshToken(token: string): JwtRefreshPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    !("sub" in decoded) ||
    !("jti" in decoded) ||
    !("type" in decoded) ||
    decoded.type !== "refresh"
  ) {
    throw new Error("Invalid refresh token payload");
  }

  return decoded as JwtRefreshPayload;
}
