import type { Response } from "express";
import type { ApiErrorCode } from "@chat/shared";

export function sendSuccess<T>(
  res: Response,
  data: T,
  statusCode = 200,
): Response {
  return res.status(statusCode).json({
    success: true as const,
    data,
  });
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code: ApiErrorCode | string,
): Response {
  return res.status(statusCode).json({
    success: false as const,
    message,
    code,
  });
}
