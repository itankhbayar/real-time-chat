import type { NextFunction, Request, Response } from "express";
import { ApiErrorCode } from "@chat/shared";
import { env } from "../config/env";
import { readCsrfCookie, readRefreshToken } from "../utils/cookies";
import { sendError } from "../utils/api-response";
import { logger } from "../utils/logger";

/**
 * Double-submit CSRF protection for cookie-authenticated mutations.
 * Required when a refresh cookie is present (browser session).
 * Skipped when refresh is only supplied in body (tests / non-browser clients).
 */
export function requireCsrf(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const cookieRefresh = req.cookies?.[env.REFRESH_COOKIE_NAME];
  const hasCookieSession =
    typeof cookieRefresh === "string" && cookieRefresh.length > 0;

  if (!hasCookieSession) {
    // Body-token clients (scripts) are not subject to browser CSRF.
    next();
    return;
  }

  const cookieToken = readCsrfCookie(req);
  const headerToken = req.get("x-csrf-token")?.trim();

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    logger.warn(
      { action: "csrf_rejected", path: req.path, ip: req.ip },
      "CSRF validation failed",
    );
    sendError(
      res,
      403,
      "Invalid or missing CSRF token",
      ApiErrorCode.FORBIDDEN,
    );
    return;
  }

  // Ensure a refresh token is actually available for the handler.
  if (!readRefreshToken(req)) {
    sendError(res, 401, "Missing refresh token", ApiErrorCode.UNAUTHORIZED);
    return;
  }

  next();
}
