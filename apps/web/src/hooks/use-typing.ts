"use client";

import { useCallback, useEffect, useRef } from "react";
import { socketClient } from "@/lib/socket";
import { useAuthStore } from "@/stores/auth-store";
import { useTypingStore } from "@/stores/typing-store";

const TYPING_IDLE_MS = 2000;

export function useTypingEmitter(conversationId: string | null) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  const stop = useCallback(() => {
    if (!conversationId || !isTypingRef.current) return;
    isTypingRef.current = false;
    socketClient.stopTyping(conversationId);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [conversationId]);

  const onInput = useCallback(() => {
    if (!conversationId) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socketClient.startTyping(conversationId);
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      stop();
    }, TYPING_IDLE_MS);
  }, [conversationId, stop]);

  useEffect(() => () => stop(), [stop]);

  return { onInput, stop };
}

export function useTypingUsers(conversationId: string | null): string[] {
  const userId = useAuthStore((s) => s.user?.id);
  const typingByConversation = useTypingStore((s) => s.typingByConversation);

  if (!conversationId) return [];
  const list = typingByConversation[conversationId] ?? [];
  return userId ? list.filter((id) => id !== userId) : list;
}
