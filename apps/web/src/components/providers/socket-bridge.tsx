"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type {
  ConversationDto,
  MessageDto,
  SocketConversationReadBroadcast,
} from "@chat/shared";
import { queryKeys } from "@/lib/query-keys";
import type { ChatMessage } from "@/lib/message-utils";
import { socketClient } from "@/lib/socket";
import { useAuthStore } from "@/stores/auth-store";
import { usePresenceStore } from "@/stores/presence-store";
import { useTypingStore } from "@/stores/typing-store";
import { useUiStore } from "@/stores/ui-store";
import type { InfiniteData } from "@tanstack/react-query";

type MessagesPage = {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
};

/**
 * Connects the socket when authenticated and fans events into
 * React Query cache + Zustand UI stores.
 */
export function SocketBridge({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken) {
      socketClient.disconnect();
      usePresenceStore.getState().reset();
      useTypingStore.getState().reset();
      return;
    }

    socketClient.connect(accessToken);

    const unsubMessage = socketClient.onMessageNew((message) => {
      mergeIncomingMessage(queryClient, message, userId);
      bumpConversationOnNewMessage(queryClient, message, userId);
    });

    const unsubUpdated = socketClient.onMessageUpdated((message) => {
      applyMessageUpdate(queryClient, message);
    });

    const unsubDeleted = socketClient.onMessageDeleted((payload) => {
      // MESSAGE_UPDATED already carries the tombstone; keep as safety net.
      applyMessageDelete(queryClient, payload.id, payload.conversationId, payload.deletedAt);
    });

    const unsubTypingStart = socketClient.onTypingStart((payload) => {
      if (payload.userId === userId) return;
      useTypingStore.getState().start(payload.conversationId, payload.userId);
    });

    const unsubTypingStop = socketClient.onTypingStop((payload) => {
      useTypingStore.getState().stop(payload.conversationId, payload.userId);
    });

    const unsubOnline = socketClient.onUserOnline((payload) => {
      usePresenceStore.getState().setOnline(payload.userId);
    });

    const unsubOffline = socketClient.onUserOffline((payload) => {
      usePresenceStore.getState().setOffline(payload.userId);
    });

    const unsubRead = socketClient.onConversationReadUpdate((payload) => {
      applyReadUpdate(queryClient, payload, userId);
    });

    return () => {
      unsubMessage();
      unsubUpdated();
      unsubDeleted();
      unsubTypingStart();
      unsubTypingStop();
      unsubOnline();
      unsubOffline();
      unsubRead();
      socketClient.disconnect();
    };
  }, [accessToken, queryClient, userId]);

  return children;
}

function mergeIncomingMessage(
  queryClient: ReturnType<typeof useQueryClient>,
  message: MessageDto,
  currentUserId: string | undefined,
): void {
  queryClient.setQueryData<InfiniteData<MessagesPage>>(
    queryKeys.messages(message.conversationId),
    (existing) => {
      if (!existing) {
        return {
          pages: [
            {
              messages: [{ ...message, status: "sent" as const }],
              nextCursor: null,
              hasMore: false,
            },
          ],
          pageParams: [undefined],
        };
      }

      // Deduplicate: match by id or optimistic clientId from this client.
      const flat = existing.pages.flatMap((p) => p.messages);
      const already = flat.some((m) => m.id === message.id);
      if (already) {
        return {
          ...existing,
          pages: existing.pages.map((page) => ({
            ...page,
            messages: page.messages.map((m) =>
              m.id === message.id
                ? { ...message, status: "sent" as const, clientId: m.clientId }
                : m,
            ),
          })),
        };
      }

      // Replace optimistic message from the same sender + content near now.
      if (currentUserId && message.sender.id === currentUserId) {
        let replaced = false;
        const pages = existing.pages.map((page, pageIndex) => {
          if (pageIndex !== 0 || replaced) return page;
          const messages = page.messages.map((m) => {
            if (
              !replaced &&
              m.status === "sending" &&
              m.clientId &&
              m.content === message.content &&
              m.sender.id === currentUserId
            ) {
              replaced = true;
              return {
                ...message,
                clientId: m.clientId,
                status: "sent" as const,
              };
            }
            return m;
          });
          return { ...page, messages };
        });

        if (replaced) {
          return { ...existing, pages };
        }
      }

      // Prepend onto newest page (API is newest-first in page[0]).
      const [first, ...rest] = existing.pages;
      if (!first) {
        return {
          pages: [
            {
              messages: [{ ...message, status: "sent" as const }],
              nextCursor: null,
              hasMore: false,
            },
          ],
          pageParams: existing.pageParams,
        };
      }

      return {
        ...existing,
        pages: [
          {
            ...first,
            messages: [{ ...message, status: "sent" as const }, ...first.messages],
          },
          ...rest,
        ],
      };
    },
  );
}

function bumpConversationOnNewMessage(
  queryClient: ReturnType<typeof useQueryClient>,
  message: MessageDto,
  currentUserId: string | undefined,
): void {
  const selectedId = useUiStore.getState().selectedConversationId;
  const isFromOther =
    Boolean(currentUserId) && message.sender.id !== currentUserId;
  const isViewing = selectedId === message.conversationId;

  // If the user is actively viewing this chat, mark read immediately.
  if (isFromOther && isViewing) {
    socketClient.markConversationRead(message.conversationId);
  }

  queryClient.setQueryData<{ conversations: ConversationDto[] }>(
    queryKeys.conversations,
    (existing) => {
      if (!existing) return existing;
      const conversations = existing.conversations.map((c) => {
        if (c.id !== message.conversationId) return c;

        let unreadCount = c.unreadCount;
        if (isFromOther) {
          unreadCount = isViewing ? 0 : (c.unreadCount ?? 0) + 1;
        }

        return {
          ...c,
          updatedAt: message.createdAt,
          unreadCount,
          lastMessage: message,
        };
      });
      conversations.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
      return { conversations };
    },
  );
}

function applyReadUpdate(
  queryClient: ReturnType<typeof useQueryClient>,
  payload: SocketConversationReadBroadcast,
  currentUserId: string | undefined,
): void {
  queryClient.setQueryData<{ conversations: ConversationDto[] }>(
    queryKeys.conversations,
    (existing) => {
      if (!existing) return existing;

      return {
        conversations: existing.conversations.map((c) => {
          if (c.id !== payload.conversationId) return c;

          const members = c.members.map((m) =>
            m.userId === payload.userId
              ? { ...m, lastReadAt: payload.lastReadAt }
              : m,
          );

          // Viewer marked this chat read → clear their badge.
          const unreadCount =
            payload.userId === currentUserId ? 0 : c.unreadCount;

          return { ...c, members, unreadCount };
        }),
      };
    },
  );
}

function applyMessageUpdate(
  queryClient: ReturnType<typeof useQueryClient>,
  message: MessageDto,
): void {
  queryClient.setQueryData<InfiniteData<MessagesPage>>(
    queryKeys.messages(message.conversationId),
    (existing) => {
      if (!existing) return existing;
      return {
        ...existing,
        pages: existing.pages.map((page) => ({
          ...page,
          messages: page.messages.map((m) =>
            m.id === message.id
              ? { ...message, clientId: m.clientId, status: "sent" as const }
              : m,
          ),
        })),
      };
    },
  );

  queryClient.setQueryData<{ conversations: ConversationDto[] }>(
    queryKeys.conversations,
    (existing) => {
      if (!existing) return existing;
      return {
        conversations: existing.conversations.map((c) => {
          if (c.id !== message.conversationId) return c;
          if (c.lastMessage?.id !== message.id) return c;
          if (message.deletedAt) {
            return { ...c, lastMessage: null };
          }
          return { ...c, lastMessage: message };
        }),
      };
    },
  );
}

function applyMessageDelete(
  queryClient: ReturnType<typeof useQueryClient>,
  messageId: string,
  conversationId: string,
  deletedAt: string,
): void {
  queryClient.setQueryData<InfiniteData<MessagesPage>>(
    queryKeys.messages(conversationId),
    (existing) => {
      if (!existing) return existing;
      return {
        ...existing,
        pages: existing.pages.map((page) => ({
          ...page,
          messages: page.messages.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  content: "",
                  type: "TEXT" as const,
                  attachmentUrl: null,
                  attachmentName: null,
                  attachmentMime: null,
                  attachmentSize: null,
                  deletedAt,
                }
              : m,
          ),
        })),
      };
    },
  );

  queryClient.setQueryData<{ conversations: ConversationDto[] }>(
    queryKeys.conversations,
    (existing) => {
      if (!existing) return existing;
      return {
        conversations: existing.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          if (c.lastMessage?.id !== messageId) return c;
          return { ...c, lastMessage: null };
        }),
      };
    },
  );
}
