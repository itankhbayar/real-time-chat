"use client";

import { useCallback } from "react";
import {
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import type { ConversationDto, MessageDto } from "@chat/shared";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { ChatMessage } from "@/lib/message-utils";
import { socketClient } from "@/lib/socket";

type MessagesPage = {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type DeleteScope = "me" | "everyone";

function patchMessageInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
  message: MessageDto,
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
          if (c.id !== conversationId) return c;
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

function removeMessageFromCache(
  queryClient: ReturnType<typeof useQueryClient>,
  conversationId: string,
  messageId: string,
): void {
  queryClient.setQueryData<InfiniteData<MessagesPage>>(
    queryKeys.messages(conversationId),
    (existing) => {
      if (!existing) return existing;
      return {
        ...existing,
        pages: existing.pages.map((page) => ({
          ...page,
          messages: page.messages.filter((m) => m.id !== messageId),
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

export function useMessageActions(conversationId: string | null) {
  const queryClient = useQueryClient();

  const editMessage = useCallback(
    async (messageId: string, content: string) => {
      if (!conversationId) return;
      try {
        let message: MessageDto;
        try {
          message = await socketClient.editMessage(messageId, content);
        } catch {
          const res = await api.editMessage(messageId, content);
          message = res.message;
        }
        patchMessageInCache(queryClient, conversationId, message);
      } catch (err) {
        throw err instanceof Error ? err : new Error("Failed to edit message");
      }
    },
    [conversationId, queryClient],
  );

  const deleteMessage = useCallback(
    async (messageId: string, scope: DeleteScope = "everyone") => {
      if (!conversationId) return;
      try {
        let result:
          | { scope: "everyone"; message: MessageDto }
          | {
              scope: "me";
              hidden: { id: string; conversationId: string; scope: "me" };
            };
        try {
          result = await socketClient.deleteMessage(messageId, scope);
        } catch {
          result = await api.deleteMessage(messageId, scope);
        }

        if (result.scope === "me") {
          // Vanish only for this user.
          removeMessageFromCache(
            queryClient,
            conversationId,
            result.hidden.id,
          );
        } else {
          // Tombstone for everyone.
          patchMessageInCache(queryClient, conversationId, result.message);
        }

        void queryClient.invalidateQueries({
          queryKey: queryKeys.conversations,
        });
      } catch (err) {
        throw err instanceof Error
          ? err
          : new Error("Failed to delete message");
      }
    },
    [conversationId, queryClient],
  );

  return { editMessage, deleteMessage };
}
