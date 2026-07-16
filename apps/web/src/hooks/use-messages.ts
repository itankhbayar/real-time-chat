"use client";

import { useCallback, useMemo } from "react";
import {
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import type {
  ConversationDto,
  CreateMessageInput,
  MessageDto,
  UploadedFileDto,
} from "@chat/shared";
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

export type SendMessageInput = {
  content: string;
  /** Already-uploaded file metadata from /api/uploads */
  file?: UploadedFileDto | null;
  /** Local blob URL for instant image preview */
  localPreviewUrl?: string;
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
    async (input: SendMessageInput) => {
      if (!conversationId || !user) return;
      const trimmed = input.content.trim();
      const file = input.file ?? null;
      if (!trimmed && !file) return;

      const clientId =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `tmp-${Date.now()}`;

      const payload: CreateMessageInput = {
        conversationId,
        content: trimmed,
        type: file ? file.type : "TEXT",
        attachmentUrl: file?.url ?? null,
        attachmentName: file?.name ?? null,
        attachmentMime: file?.mime ?? null,
        attachmentSize: file?.size ?? null,
      };

      const optimistic = createOptimisticMessage({
        conversationId,
        content: trimmed,
        sender: user,
        clientId,
        type: payload.type,
        attachmentUrl: payload.attachmentUrl,
        attachmentName: payload.attachmentName,
        attachmentMime: payload.attachmentMime,
        attachmentSize: payload.attachmentSize,
        localPreviewUrl: input.localPreviewUrl,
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

      bumpConversationLastMessage(queryClient, optimistic);

      try {
        // Prefer realtime socket; fall back to REST if socket times out / fails.
        let confirmed: MessageDto;
        try {
          confirmed = await socketClient.sendMessage(payload);
        } catch (socketErr) {
          const rest = await api.sendMessage(payload);
          confirmed = rest.message;
          // Still notify others if we had to use REST.
          void socketErr;
        }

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
                        // Keep local preview until server URL paints (avoid flash).
                        localPreviewUrl: m.localPreviewUrl,
                      }
                    : m,
                ),
              })),
            };
          },
        );

        bumpConversationLastMessage(queryClient, confirmed);

        // Drop blob preview after a tick so <img> can switch to server URL.
        if (input.localPreviewUrl) {
          window.setTimeout(() => {
            URL.revokeObjectURL(input.localPreviewUrl!);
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
                        ? { ...m, localPreviewUrl: undefined }
                        : m,
                    ),
                  })),
                };
              },
            );
          }, 1500);
        }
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
        throw new Error("Failed to send message");
      }
    },
    [conversationId, queryClient, user],
  );
}

function bumpConversationLastMessage(
  queryClient: ReturnType<typeof useQueryClient>,
  message: MessageDto,
): void {
  queryClient.setQueryData<{ conversations: ConversationDto[] }>(
    queryKeys.conversations,
    (existing) => {
      if (!existing) return existing;
      const conversations = existing.conversations.map((c) =>
        c.id === message.conversationId
          ? {
              ...c,
              updatedAt: message.createdAt,
              lastMessage: message,
            }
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
