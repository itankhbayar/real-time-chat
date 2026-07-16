import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessagesService } from "../../src/modules/messages/messages.service";
import type { MessagesRepository } from "../../src/modules/messages/messages.repository";
import * as conversationsRepoModule from "../../src/modules/conversations/conversations.repository";

function makeMessage(overrides: Record<string, unknown> = {}) {
  const now = new Date();
  return {
    id: "msg_1",
    conversationId: "c1",
    senderId: "user_1",
    content: "hello",
    type: "TEXT" as const,
    attachmentUrl: null,
    attachmentName: null,
    attachmentMime: null,
    attachmentSize: null,
    editedAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    sender: {
      id: "user_1",
      name: "Ada",
      email: "ada@example.com",
      password: "x",
      avatar: null,
      createdAt: now,
      updatedAt: now,
    },
    ...overrides,
  };
}

describe("MessagesService", () => {
  const repo: MessagesRepository = {
    create: vi.fn(),
    findById: vi.fn(),
    updateContent: vi.fn(),
    softDelete: vi.fn(),
    hideForUser: vi.fn(),
    findLatestInConversation: vi.fn(),
    listByConversation: vi.fn(),
  };

  let service: MessagesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MessagesService(repo);
    vi.spyOn(
      conversationsRepoModule.conversationsRepository,
      "findMembership",
    ).mockResolvedValue({
      id: "m1",
      conversationId: "c1",
      userId: "user_1",
      joinedAt: new Date(),
      lastReadAt: null,
    });
  });

  it("send rejects non-members", async () => {
    vi.spyOn(
      conversationsRepoModule.conversationsRepository,
      "findMembership",
    ).mockResolvedValue(null);

    await expect(
      service.send("user_1", {
        conversationId: "c1",
        content: "hello",
      }),
    ).rejects.toMatchObject({ statusCode: 403 });

    expect(repo.create).not.toHaveBeenCalled();
  });

  it("send persists for members", async () => {
    vi.mocked(repo.create).mockResolvedValue(makeMessage());

    const dto = await service.send("user_1", {
      conversationId: "c1",
      content: "hello",
    });

    expect(dto.id).toBe("msg_1");
    expect(dto.type).toBe("TEXT");
  });

  it("delete for me hides for any member", async () => {
    vi.mocked(repo.findById).mockResolvedValue(
      makeMessage({ senderId: "user_2" }),
    );
    vi.mocked(repo.hideForUser).mockResolvedValue(undefined);

    const result = await service.delete("user_1", "msg_1", "me");
    expect(result.scope).toBe("me");
    if (result.scope === "me") {
      expect(result.hidden.id).toBe("msg_1");
    }
    expect(repo.hideForUser).toHaveBeenCalled();
    expect(repo.softDelete).not.toHaveBeenCalled();
  });

  it("delete for everyone only by sender", async () => {
    vi.mocked(repo.findById).mockResolvedValue(
      makeMessage({ senderId: "user_2" }),
    );

    await expect(
      service.delete("user_1", "msg_1", "everyone"),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("delete for everyone soft-deletes own message", async () => {
    const now = new Date();
    vi.mocked(repo.findById).mockResolvedValue(makeMessage());
    vi.mocked(repo.softDelete).mockResolvedValue(
      makeMessage({ content: "", deletedAt: now }),
    );

    const result = await service.delete("user_1", "msg_1", "everyone");
    expect(result.scope).toBe("everyone");
    if (result.scope === "everyone") {
      expect(result.message.deletedAt).toBeTruthy();
    }
  });

  it("listForConversation enforces membership", async () => {
    vi.spyOn(
      conversationsRepoModule.conversationsRepository,
      "findMembership",
    ).mockResolvedValue(null);

    await expect(
      service.listForConversation("c1", "user_1", { limit: 30 }),
    ).rejects.toMatchObject({ statusCode: 403 });
  });
});
