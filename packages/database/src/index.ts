import { PrismaClient } from "@prisma/client";

/**
 * PrismaClient singleton.
 * In development, reuses the same instance across hot reloads to avoid
 * exhausting database connections.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export { PrismaClient };
export type {
  User,
  RefreshToken,
  Conversation,
  ConversationMember,
  Message,
  Prisma,
} from "@prisma/client";
export { ConversationType, MessageType } from "@prisma/client";
