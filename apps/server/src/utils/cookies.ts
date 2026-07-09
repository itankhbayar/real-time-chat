import type { CookieOptions, Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { env } from "../config/env";
import { getRefreshTokenExpiresInSeconds } from "./jwt";

export function refreshCookieOptions(): CookieOptions {
  const maxAgeMs = getRefreshTokenExpiresInSeconds() * 1000;

  const options: CookieOptions = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    // Path "/" so same-site Next.js rewrites (e.g. /backend/api/auth/*) receive the cookie.
    path: "/",
    maxAge: maxAgeMs,
  };

  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }

  return options;
}

export function csrfCookieOptions(): CookieOptions {
  const options: CookieOptions = {
    httpOnly: false, // double-submit: JS must read this value
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: "/",
    maxAge: getRefreshTokenExpiresInSeconds() * 1000,
  };

  if (env.COOKIE_DOMAIN) {
    options.domain = env.COOKIE_DOMAIN;
  }

  return options;
}

export function setAuthCookies(
  res: Response,
  refreshToken: string,
): string {
  const csrfToken = randomBytes(32).toString("base64url");

  res.cookie(env.REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
  res.cookie(env.CSRF_COOKIE_NAME, csrfToken, csrfCookieOptions());

  return csrfToken;
}

export function clearAuthCookies(res: Response): void {
  const base = {
    path: "/" as const,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };

  res.clearCookie(env.REFRESH_COOKIE_NAME, {
    ...base,
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
  });
  res.clearCookie(env.CSRF_COOKIE_NAME, {
    ...base,
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
  });
}

export function readRefreshToken(req: Request): string | undefined {
  const fromCookie = req.cookies?.[env.REFRESH_COOKIE_NAME];
  if (typeof fromCookie === "string" && fromCookie.length > 0) {
    return fromCookie;
  }

  // Body fallback for tests / migration tooling only.
  const body = req.body as { refreshToken?: unknown } | undefined;
  if (typeof body?.refreshToken === "string" && body.refreshToken.length > 0) {
    return body.refreshToken;
  }

  return undefined;
}

export function readCsrfCookie(req: Request): string | undefined {
  const value = req.cookies?.[env.CSRF_COOKIE_NAME];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
