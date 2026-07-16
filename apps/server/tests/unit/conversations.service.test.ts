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
    advanceLastReadAt: vi.fn(),
    countUnreadByConversation: vi.fn(),
  };

  let service: ConversationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ConversationsService(repo);
    vi.mocked(repo.countUnreadByConversation).mockResolvedValue(new Map());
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
          lastReadAt: null,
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
          lastReadAt: null,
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
    vi.mocked(repo.countUnreadByConversation).mockResolvedValue(
      new Map([["c1", 0]]),
    );

    const result = await service.createDirect("user_1", { userId: "user_2" });
    expect(result.id).toBe("c1");
    expect(result.unreadCount).toBe(0);
    expect(result.lastMessage).toBeNull();
    expect(result.members[0]?.lastReadAt).toBeNull();
    expect(repo.createDirect).not.toHaveBeenCalled();
  });

  it("marks conversation as read", async () => {
    const now = new Date();
    vi.mocked(repo.findMembership).mockResolvedValue({
      id: "m1",
      conversationId: "c1",
      userId: "user_1",
      joinedAt: now,
      lastReadAt: null,
    });
    vi.mocked(repo.advanceLastReadAt).mockResolvedValue({
      id: "m1",
      conversationId: "c1",
      userId: "user_1",
      joinedAt: now,
      lastReadAt: now,
    });

    const result = await service.markRead("c1", "user_1", {});
    expect(result.conversationId).toBe("c1");
    expect(result.userId).toBe("user_1");
    expect(result.lastReadAt).toBe(now.toISOString());
  });
});
