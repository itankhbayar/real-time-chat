"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ConversationDto } from "@chat/shared";
import { queryKeys } from "@/lib/query-keys";
import { socketClient } from "@/lib/socket";
import { useAuthStore } from "@/stores/auth-store";

/**
 * When a conversation is open, mark it read over the socket and zero the badge.
 * Re-marks when new messages arrive while still selected (via socket-bridge too).
 */
export function useMarkConversationRead(conversationId: string | null): void {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const lastMarkedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!conversationId || !userId) return;

    // Avoid spam when React Strict Mode double-mounts the same id.
    if (lastMarkedRef.current === conversationId) {
      // Still allow re-mark after a short delay if we remount with same id
      // from navigation away and back — reset when id changes below.
    }
    lastMarkedRef.current = conversationId;

    socketClient.markConversationRead(conversationId);

    // Optimistic local update for instant badge clear + lastReadAt for self.
    const now = new Date().toISOString();
    queryClient.setQueryData<{ conversations: ConversationDto[] }>(
      queryKeys.conversations,
      (existing) => {
        if (!existing) return existing;
        return {
          conversations: existing.conversations.map((c) => {
            if (c.id !== conversationId) return c;
            return {
              ...c,
              unreadCount: 0,
              members: c.members.map((m) =>
                m.userId === userId ? { ...m, lastReadAt: now } : m,
              ),
            };
          }),
        };
      },
    );

    return () => {
      // Allow mark again when leaving and re-entering.
      if (lastMarkedRef.current === conversationId) {
        lastMarkedRef.current = null;
      }
    };
  }, [conversationId, userId, queryClient]);
}
