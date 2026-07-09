import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConversationsService } from "../../src/modules/conversations/conversations.service";
import type { ConversationsRepository } from "../../src/modules/conversations/conversations.repository";
import * as usersRepoModule from "../../src/modules/users/users.repository";

describe("ConversationsService", () => {
  const repo: ConversationsRepository = {
    findByIdWithMembers: vi.fn(),
    findMembership: vi.fn(),
    findDirectBetweenUsers: vi.fn(),
    listForUser: vi.fn(),
    createDirect: vi.fn(),
    createGroup: vi.fn(),
  };

  let service: ConversationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ConversationsService(repo);
  });

  it("rejects direct conversation with self", async () => {
    await expect(
      service.createDirect("user_1", { userId: "user_1" }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("forbids getById when not a member", async () => {
    vi.mocked(repo.findByIdWithMembers).mockResolvedValue({
      id: "c1",
      type: "DIRECT",
      name: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      members: [],
    });
    vi.mocked(repo.findMembership).mockResolvedValue(null);

    await expect(service.getByIdForUser("c1", "user_1")).rejects.toMatchObject({
      statusCode: 403,
    });
  });

  it("returns existing direct conversation (idempotent)", async () => {
    const now = new Date();
    const existing = {
      id: "c1",
      type: "DIRECT" as const,
      name: null,
      createdAt: now,
      updatedAt: now,
      members: [
        {
          id: "m1",
          conversationId: "c1",
          userId: "user_1",
          joinedAt: now,
          user: {
            id: "user_1",
            name: "A",
            email: "a@example.com",
            password: "x",
            avatar: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        {
          id: "m2",
          conversationId: "c1",
          userId: "user_2",
          joinedAt: now,
          user: {
            id: "user_2",
            name: "B",
            email: "b@example.com",
            password: "x",
            avatar: null,
            createdAt: now,
            updatedAt: now,
          },
        },
      ],
    };

    vi.spyOn(usersRepoModule.usersRepository, "findById").mockResolvedValue(
      existing.members[1]!.user,
    );
    vi.mocked(repo.findDirectBetweenUsers).mockResolvedValue(existing);

    const result = await service.createDirect("user_1", { userId: "user_2" });
    expect(result.id).toBe("c1");
    expect(repo.createDirect).not.toHaveBeenCalled();
  });
});
