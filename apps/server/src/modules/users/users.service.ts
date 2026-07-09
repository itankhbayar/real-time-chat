import type {
  PublicUser,
  UpdateProfileInput,
  UserSearchQuery,
} from "@chat/shared";
import { AppError } from "../../utils/app-error";
import { toPublicUser } from "../../utils/user-mapper";
import { usersRepository, type UsersRepository } from "./users.repository";

export class UsersService {
  constructor(private readonly repo: UsersRepository = usersRepository) {}

  async getById(id: string): Promise<PublicUser> {
    const user = await this.repo.findById(id);
    if (!user) {
      throw AppError.notFound("User not found");
    }
    return toPublicUser(user);
  }

  async search(
    query: UserSearchQuery,
    currentUserId: string,
  ): Promise<PublicUser[]> {
    const users = await this.repo.search({
      query: query.q,
      limit: query.limit,
      excludeUserId: currentUserId,
    });
    return users.map(toPublicUser);
  }

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<PublicUser> {
    const existing = await this.repo.findById(userId);
    if (!existing) {
      throw AppError.notFound("User not found");
    }

    const updated = await this.repo.updateProfile(userId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.avatar !== undefined ? { avatar: input.avatar } : {}),
    });

    return toPublicUser(updated);
  }
}

export const usersService = new UsersService();
