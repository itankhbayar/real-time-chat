import type { NextFunction, Request, Response } from "express";

/**
 * Light input sanitization: strip null bytes from strings.
 * Content length / schema validation remain Zod's job.
 * XSS for display is handled by React; we do not HTML-escape message bodies.
 */
export function sanitizeRequest(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeValue(req.query) as Request["query"];
  }
  next();
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(/\u0000/g, "");
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      out[key] = sanitizeValue(nested);
    }
    return out;
  }
  return value;
}
