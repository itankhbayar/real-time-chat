import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";

type RequestTarget = "body" | "query" | "params";

/**
 * Validates a request slice with a Zod schema and replaces it with parsed data
 * (includes transforms such as email lowercasing).
 */
export function validate<T>(schema: ZodSchema<T>, target: RequestTarget = "body") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);

    if (!result.success) {
      next(result.error);
      return;
    }

    // Express types are loose; assign validated payload back onto the request.
    (req as Request & Record<RequestTarget, T>)[target] = result.data;
    next();
  };
}
