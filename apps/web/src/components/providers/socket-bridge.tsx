"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ConversationDto, MessageDto } from "@chat/shared";
import { queryKeys } from "@/lib/query-keys";
import type { ChatMessage } from "@/lib/message-utils";
import { socketClient } from "@/lib/socket";
import { useAuthStore } from "@/stores/auth-store";
import { usePresenceStore } from "@/stores/presence-store";
import { useTypingStore } from "@/stores/typing-store";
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
      bumpConversationUpdatedAt(queryClient, message);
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

    return () => {
      unsubMessage();
      unsubTypingStart();
      unsubTypingStop();
      unsubOnline();
      unsubOffline();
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

function bumpConversationUpdatedAt(
  queryClient: ReturnType<typeof useQueryClient>,
  message: MessageDto,
): void {
  queryClient.setQueryData<{ conversations: ConversationDto[] }>(
    queryKeys.conversations,
    (existing) => {
      if (!existing) return existing;
      const conversations = existing.conversations.map((c) =>
        c.id === message.conversationId
          ? { ...c, updatedAt: message.createdAt }
          : c,
      );
      conversations.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
      return { conversations };
    },
  );
}
