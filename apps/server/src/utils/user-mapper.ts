import type { User } from "@chat/database";
import type { PublicUser } from "@chat/shared";

/** Strip secrets and normalize dates for API responses. */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
