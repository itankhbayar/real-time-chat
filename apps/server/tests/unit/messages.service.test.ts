import { beforeEach, describe, expect, it, vi } from "vitest";
import { MessagesService } from "../../src/modules/messages/messages.service";
import type { MessagesRepository } from "../../src/modules/messages/messages.repository";
import * as conversationsRepoModule from "../../src/modules/conversations/conversations.repository";

describe("MessagesService", () => {
  const repo: MessagesRepository = {
    create: vi.fn(),
    listByConversation: vi.fn(),
  };

  let service: MessagesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MessagesService(repo);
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
    const now = new Date();
    vi.spyOn(
      conversationsRepoModule.conversationsRepository,
      "findMembership",
    ).mockResolvedValue({
      id: "m1",
      conversationId: "c1",
      userId: "user_1",
      joinedAt: now,
    });

    vi.mocked(repo.create).mockResolvedValue({
      id: "msg_1",
      conversationId: "c1",
      senderId: "user_1",
      content: "hello",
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
    });

    const dto = await service.send("user_1", {
      conversationId: "c1",
      content: "hello",
    });

    expect(dto.id).toBe("msg_1");
    expect(dto.sender.email).toBe("ada@example.com");
    expect(dto).not.toHaveProperty("password");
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
