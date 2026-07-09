import { createHash } from "node:crypto";

/**
 * Hash refresh tokens before persistence.
 * SHA-256 is sufficient for high-entropy random tokens (not passwords).
 */
export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}
