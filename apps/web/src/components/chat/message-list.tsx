"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import type { ConversationDto } from "@chat/shared";
import {
  formatMessageDateDivider,
  groupMessages,
  isSameDay,
  type ChatMessage,
} from "@/lib/message-utils";
import { isMessageSeenByOthers } from "@/lib/conversation-utils";
import { useAuthStore } from "@/stores/auth-store";
import { MessageItem } from "./message-item";

type MessageListProps = {
  messages: ChatMessage[];
  conversation: ConversationDto | null;
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => void;
  /** Jump-to target from in-chat search. */
  highlightedMessageId?: string | null;
  onEditMessage?: (messageId: string, content: string) => Promise<void>;
  onDeleteMessage?: (
    messageId: string,
    scope: "me" | "everyone",
  ) => Promise<void>;
};

export function MessageList({
  messages,
  conversation,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  fetchNextPage,
  highlightedMessageId = null,
  onEditMessage,
  onDeleteMessage,
}: MessageListProps) {
  const currentUserId = useAuthStore((s) => s.user?.id) ?? "";
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const prevScrollHeightRef = useRef(0);
  const prevMessageCountRef = useRef(0);
  const lastScrolledHighlightRef = useRef<string | null>(null);

  const groups = useMemo(() => groupMessages(messages), [messages]);

  /** Show "Seen" only under the latest own message that peers have read. */
  const latestSeenOwnMessageId = useMemo(() => {
    if (!currentUserId || !conversation) return null;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (!m || m.sender.id !== currentUserId) continue;
      if (m.status === "sending" || m.status === "failed") continue;
      if (m.deletedAt) continue;
      if (isMessageSeenByOthers(conversation, m.createdAt, currentUserId)) {
        return m.clientId ?? m.id;
      }
      // Latest own message exists but not seen yet — stop (no "Seen" label).
      return null;
    }
    return null;
  }, [messages, conversation, currentUserId]);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;

    // Load older messages when near the top (infinite scroll up).
    if (el.scrollTop < 120 && hasNextPage && !isFetchingNextPage) {
      prevScrollHeightRef.current = el.scrollHeight;
      fetchNextPage();
    }
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  // Preserve scroll position after prepending older pages.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (prevScrollHeightRef.current > 0 && isFetchingNextPage === false) {
      const delta = el.scrollHeight - prevScrollHeightRef.current;
      if (delta > 0 && el.scrollTop < 200) {
        el.scrollTop = delta;
        prevScrollHeightRef.current = 0;
      }
    }
  }, [messages, isFetchingNextPage]);

  // Auto-scroll on new messages when user is near bottom.
  useEffect(() => {
    const grew = messages.length > prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;

    if (grew && stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Initial scroll to bottom when conversation loads.
  useEffect(() => {
    if (!isLoading && messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "auto" });
      stickToBottomRef.current = true;
    }
  }, [isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Jump to a message from search: scroll when present, else load older pages.
  useEffect(() => {
    if (!highlightedMessageId || isLoading) return;

    const container = containerRef.current;
    if (!container) return;

    const target = container.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(highlightedMessageId)}"]`,
    );

    if (target) {
      if (lastScrolledHighlightRef.current !== highlightedMessageId) {
        stickToBottomRef.current = false;
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        lastScrolledHighlightRef.current = highlightedMessageId;
      }
      return;
    }

    // Message not in the loaded window — keep paging older history.
    if (hasNextPage && !isFetchingNextPage) {
      prevScrollHeightRef.current = container.scrollHeight;
      fetchNextPage();
    }
  }, [
    highlightedMessageId,
    messages,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  ]);

  useEffect(() => {
    if (!highlightedMessageId) {
      lastScrolledHighlightRef.current = null;
    }
  }, [highlightedMessageId]);

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
        Loading messages…
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="text-lg font-medium text-white">No messages yet</p>
        <p className="mt-1 text-sm text-slate-400">
          Say hello — your message will appear here in real time.
        </p>
      </div>
    );
  }

  let lastDate: string | null = null;

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col px-3 pb-3 pt-1 sm:px-6 md:px-8">
        <div className="flex justify-center py-3">
          {isFetchingNextPage ? (
            <span className="text-xs text-slate-500">
              Loading older messages…
            </span>
          ) : hasNextPage ? (
            <button
              type="button"
              onClick={() => {
                const el = containerRef.current;
                if (el) prevScrollHeightRef.current = el.scrollHeight;
                fetchNextPage();
              }}
              className="text-xs text-accent hover:underline"
            >
              Load older messages
            </button>
          ) : (
            <span className="text-xs text-slate-600">
              Beginning of conversation
            </span>
          )}
        </div>

        {groups.map((group) => {
          const first = group.messages[0];
          if (!first) return null;

          const showDivider =
            !lastDate || !isSameDay(lastDate, first.createdAt);
          if (showDivider) {
            lastDate = first.createdAt;
          }

          return (
            <div key={group.key}>
              {showDivider && (
                <div className="relative my-4">
                  <div className="absolute inset-x-0 top-1/2 border-t border-surface-border" />
                  <div className="relative flex justify-center">
                    <span className="bg-surface px-3 text-xs font-medium text-slate-500">
                      {formatMessageDateDivider(first.createdAt)}
                    </span>
                  </div>
                </div>
              )}
              {group.messages.map((message, index) => {
                const key = message.clientId ?? message.id;
                return (
                  <MessageItem
                    key={key}
                    message={message}
                    showHeader={index === 0}
                    isOwn={message.sender.id === currentUserId}
                    showSeen={key === latestSeenOwnMessageId}
                    highlighted={message.id === highlightedMessageId}
                    onEdit={onEditMessage}
                    onDelete={onDeleteMessage}
                  />
                );
              })}
            </div>
          );
        })}
        <div ref={bottomRef} className="h-1" />
      </div>
    </div>
  );
}
