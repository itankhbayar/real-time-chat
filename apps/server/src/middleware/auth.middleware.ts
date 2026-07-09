import type { NextFunction, Request, Response } from "express";
import { ApiErrorCode } from "@chat/shared";
import { verifyAccessToken } from "../utils/jwt";
import { sendError } from "../utils/api-response";

export type AuthenticatedUser = {
  id: string;
  email: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Requires a valid Bearer access token and attaches `req.user`.
 */
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    sendError(res, 401, "Missing or invalid Authorization header", ApiErrorCode.UNAUTHORIZED);
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    sendError(res, 401, "Missing access token", ApiErrorCode.UNAUTHORIZED);
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
    };
    next();
  } catch {
    sendError(res, 401, "Invalid or expired access token", ApiErrorCode.UNAUTHORIZED);
  }
}
