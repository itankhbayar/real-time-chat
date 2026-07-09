"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  formatMessageDateDivider,
  groupMessages,
  isSameDay,
  type ChatMessage,
} from "@/lib/message-utils";
import { MessageItem } from "./message-item";

type MessageListProps = {
  messages: ChatMessage[];
  isLoading: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => void;
};

export function MessageList({
  messages,
  isLoading,
  isFetchingNextPage,
  hasNextPage,
  fetchNextPage,
}: MessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const prevScrollHeightRef = useRef(0);
  const prevMessageCountRef = useRef(0);

  const groups = useMemo(() => groupMessages(messages), [messages]);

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
      className="flex-1 overflow-y-auto"
    >
      <div className="flex justify-center py-3">
        {isFetchingNextPage ? (
          <span className="text-xs text-slate-500">Loading older messages…</span>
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
          <span className="text-xs text-slate-600">Beginning of conversation</span>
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
              <div className="relative my-4 px-4">
                <div className="absolute inset-x-4 top-1/2 border-t border-surface-border" />
                <div className="relative flex justify-center">
                  <span className="bg-surface px-3 text-xs font-medium text-slate-500">
                    {formatMessageDateDivider(first.createdAt)}
                  </span>
                </div>
              </div>
            )}
            {group.messages.map((message, index) => (
              <MessageItem
                key={message.clientId ?? message.id}
                message={message}
                showHeader={index === 0}
              />
            ))}
          </div>
        );
      })}
      <div ref={bottomRef} className="h-1" />
    </div>
  );
}
