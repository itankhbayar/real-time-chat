"use client";

import { useCallback, useMemo } from "react";
import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import {
  createOptimisticMessage,
  type ChatMessage,
} from "@/lib/message-utils";
import { socketClient } from "@/lib/socket";
import { useAuthStore } from "@/stores/auth-store";

type MessagesPage = {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
};

export function useMessages(conversationId: string | null) {
  const query = useInfiniteQuery({
    queryKey: conversationId
      ? queryKeys.messages(conversationId)
      : ["messages", "none"],
    enabled: Boolean(conversationId),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      if (!conversationId) {
        return { messages: [], nextCursor: null, hasMore: false };
      }
      const result = await api.listMessages(conversationId, {
        cursor: pageParam,
        limit: 30,
      });
      return {
        ...result,
        messages: result.messages.map((m) => ({
          ...m,
          status: "sent" as const,
        })),
      };
    },
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
  });

  /** Chronological (oldest → newest) for rendering. */
  const messages = useMemo(() => {
    if (!query.data) return [] as ChatMessage[];
    const newestFirst = query.data.pages.flatMap((page) => page.messages);
    return [...newestFirst].reverse();
  }, [query.data]);

  return {
    ...query,
    messages,
  };
}

export function useSendMessage(conversationId: string | null) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);

  return useCallback(
    async (content: string) => {
      if (!conversationId || !user) return;
      const trimmed = content.trim();
      if (!trimmed) return;

      const clientId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `tmp-${Date.now()}`;

      const optimistic = createOptimisticMessage({
        conversationId,
        content: trimmed,
        sender: user,
        clientId,
      });

      queryClient.setQueryData<InfiniteData<MessagesPage>>(
        queryKeys.messages(conversationId),
        (existing) => {
          if (!existing) {
            return {
              pages: [
                {
                  messages: [optimistic],
                  nextCursor: null,
                  hasMore: false,
                },
              ],
              pageParams: [undefined],
            };
          }

          const [first, ...rest] = existing.pages;
          if (!first) {
            return {
              ...existing,
              pages: [
                {
                  messages: [optimistic],
                  nextCursor: null,
                  hasMore: false,
                },
              ],
            };
          }

          return {
            ...existing,
            pages: [
              { ...first, messages: [optimistic, ...first.messages] },
              ...rest,
            ],
          };
        },
      );

      try {
        const confirmed = await socketClient.sendMessage({
          conversationId,
          content: trimmed,
        });

        queryClient.setQueryData<InfiniteData<MessagesPage>>(
          queryKeys.messages(conversationId),
          (existing) => {
            if (!existing) return existing;
            return {
              ...existing,
              pages: existing.pages.map((page) => ({
                ...page,
                messages: page.messages.map((m) =>
                  m.clientId === clientId
                    ? {
                        ...confirmed,
                        clientId,
                        status: "sent" as const,
                      }
                    : m,
                ),
              })),
            };
          },
        );
      } catch {
        queryClient.setQueryData<InfiniteData<MessagesPage>>(
          queryKeys.messages(conversationId),
          (existing) => {
            if (!existing) return existing;
            return {
              ...existing,
              pages: existing.pages.map((page) => ({
                ...page,
                messages: page.messages.map((m) =>
                  m.clientId === clientId
                    ? { ...m, status: "failed" as const }
                    : m,
                ),
              })),
            };
          },
        );
      }
    },
    [conversationId, queryClient, user],
  );
}
