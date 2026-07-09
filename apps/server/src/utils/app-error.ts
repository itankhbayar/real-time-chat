import type { ApiErrorCode } from "@chat/shared";
import { ApiErrorCode as Codes } from "@chat/shared";

/**
 * Typed operational errors thrown from services and caught by error middleware.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode | string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode = 500,
    code: ApiErrorCode | string = Codes.INTERNAL_ERROR,
    isOperational = true,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Error.captureStackTrace?.(this, this.constructor);
  }

  static unauthorized(message = "Unauthorized"): AppError {
    return new AppError(message, 401, Codes.UNAUTHORIZED);
  }

  static forbidden(message = "Forbidden"): AppError {
    return new AppError(message, 403, Codes.FORBIDDEN);
  }

  static notFound(message = "Resource not found"): AppError {
    return new AppError(message, 404, Codes.NOT_FOUND);
  }

  static conflict(message: string): AppError {
    return new AppError(message, 409, Codes.CONFLICT);
  }

  static validation(message: string): AppError {
    return new AppError(message, 400, Codes.VALIDATION_ERROR);
  }
}
