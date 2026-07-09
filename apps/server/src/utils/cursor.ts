/**
 * Opaque cursor for keyset pagination on (createdAt DESC, id DESC).
 * Avoids OFFSET which degrades as pages grow.
 */

export type MessageCursor = {
  createdAt: string;
  id: string;
};

export function encodeMessageCursor(cursor: MessageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeMessageCursor(raw: string): MessageCursor {
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    ) as unknown;

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("createdAt" in parsed) ||
      !("id" in parsed) ||
      typeof (parsed as MessageCursor).createdAt !== "string" ||
      typeof (parsed as MessageCursor).id !== "string"
    ) {
      throw new Error("Invalid cursor shape");
    }

    const date = new Date((parsed as MessageCursor).createdAt);
    if (Number.isNaN(date.getTime())) {
      throw new Error("Invalid cursor date");
    }

    return {
      createdAt: (parsed as MessageCursor).createdAt,
      id: (parsed as MessageCursor).id,
    };
  } catch {
    throw new Error("Invalid cursor");
  }
}
