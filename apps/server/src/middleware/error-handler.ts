import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ApiErrorCode } from "@chat/shared";
import { AppError } from "../utils/app-error";
import { sendError } from "../utils/api-response";
import { env } from "../config/env";
import { logger } from "../utils/logger";

export function notFoundHandler(
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  sendError(res, 404, "Route not found", ApiErrorCode.NOT_FOUND);
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(
        {
          err,
          action: "http.error",
          path: req.path,
          userId: req.user?.id,
        },
        err.message,
      );
    }
    sendError(res, err.statusCode, err.message, err.code);
    return;
  }

  if (err instanceof ZodError) {
    const message = err.issues.map((issue) => issue.message).join("; ");
    sendError(res, 400, message, ApiErrorCode.VALIDATION_ERROR);
    return;
  }

  // CORS errors from the cors package
  if (err instanceof Error && err.message.startsWith("CORS blocked")) {
    sendError(res, 403, err.message, ApiErrorCode.FORBIDDEN);
    return;
  }

  logger.error(
    {
      err,
      action: "http.unhandled_error",
      path: req.path,
      method: req.method,
      userId: req.user?.id,
    },
    "unhandled error",
  );

  // Never expose stack traces or internal details in production.
  const message =
    env.NODE_ENV === "production"
      ? "Internal server error"
      : err instanceof Error
        ? err.message
        : "Internal server error";

  sendError(res, 500, message, ApiErrorCode.INTERNAL_ERROR);
}
