import { prisma, type User } from "@chat/database";

export type UpdateUserProfileData = {
  name?: string;
  avatar?: string | null;
};

/**
 * Data-access for user profiles and search.
 * Auth-specific user writes stay in AuthRepository.
 */
export class UsersRepository {
  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  }

  async updateProfile(id: string, data: UpdateUserProfileData): Promise<User> {
    return prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.avatar !== undefined ? { avatar: data.avatar } : {}),
      },
    });
  }

  /**
   * Case-insensitive name/email search. Excludes the caller.
   * Uses contains + mode: 'insensitive' (PostgreSQL).
   */
  async search(params: {
    query: string;
    limit: number;
    excludeUserId: string;
  }): Promise<User[]> {
    return prisma.user.findMany({
      where: {
        id: { not: params.excludeUserId },
        OR: [
          { name: { contains: params.query, mode: "insensitive" } },
          { email: { contains: params.query, mode: "insensitive" } },
        ],
      },
      take: params.limit,
      orderBy: { name: "asc" },
    });
  }

  async findManyByIds(ids: string[]): Promise<User[]> {
    if (ids.length === 0) {
      return [];
    }

    return prisma.user.findMany({
      where: { id: { in: ids } },
    });
  }
}

export const usersRepository = new UsersRepository();
