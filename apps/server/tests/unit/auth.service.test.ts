import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@chat/database";
import { AuthService } from "../../src/modules/auth/auth.service";
import type { AuthRepository } from "../../src/modules/auth/auth.repository";
import { AppError } from "../../src/utils/app-error";

function makeUser(overrides: Partial<User> = {}): User {
  const now = new Date();
  return {
    id: "user_1",
    name: "Ada",
    email: "ada@example.com",
    password: "hashed",
    avatar: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("AuthService", () => {
  const repo: AuthRepository = {
    findUserByEmail: vi.fn(),
    findUserById: vi.fn(),
    createUser: vi.fn(),
    createRefreshToken: vi.fn(),
    findRefreshTokenByHash: vi.fn(),
    revokeRefreshToken: vi.fn(),
    revokeAllRefreshTokensForUser: vi.fn(),
  };

  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(repo);
  });

  it("register rejects duplicate email", async () => {
    vi.mocked(repo.findUserByEmail).mockResolvedValue(makeUser());

    await expect(
      service.register({
        name: "Ada",
        email: "ada@example.com",
        password: "password123",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("login rejects unknown user with generic error", async () => {
    vi.mocked(repo.findUserByEmail).mockResolvedValue(null);

    await expect(
      service.login({ email: "missing@example.com", password: "password123" }),
    ).rejects.toBeInstanceOf(AppError);

    await expect(
      service.login({ email: "missing@example.com", password: "password123" }),
    ).rejects.toMatchObject({ message: "Invalid email or password" });
  });

  it("getMe returns public user", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(makeUser());

    const user = await service.getMe("user_1");
    expect(user.email).toBe("ada@example.com");
    expect(user).not.toHaveProperty("password");
  });

  it("getMe throws when missing", async () => {
    vi.mocked(repo.findUserById).mockResolvedValue(null);
    await expect(service.getMe("nope")).rejects.toMatchObject({ statusCode: 404 });
  });
});
