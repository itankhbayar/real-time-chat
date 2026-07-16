"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { MessageDto } from "@chat/shared";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { formatConversationListTime } from "@/lib/message-utils";
import { UserAvatar } from "@/components/ui/user-avatar";

type MessageSearchPanelProps = {
  conversationId: string;
  open: boolean;
  onClose: () => void;
  onSelectMessage: (message: MessageDto) => void;
};

export function MessageSearchPanel({
  conversationId,
  open,
  onClose,
  onSelectMessage,
}: MessageSearchPanelProps) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    if (!open) {
      setQ("");
      setDebounced("");
    }
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 280);
    return () => clearTimeout(t);
  }, [q]);

  const search = useQuery({
    queryKey: queryKeys.messageSearch(conversationId, debounced),
    queryFn: () =>
      api.searchMessagesInConversation(conversationId, debounced, 40),
    enabled: open && debounced.length >= 1,
    staleTime: 10_000,
  });

  if (!open) return null;

  const results = search.data?.messages ?? [];

  return (
    <div className="shrink-0 border-b border-surface-border bg-[#0c1017]">
      <div className="flex items-center gap-2 px-3 py-2 sm:px-6 md:px-8">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3-3" strokeLinecap="round" />
            </svg>
          </span>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search in this chat…"
            className="input-touch w-full rounded-xl border border-surface-border bg-surface py-2.5 pl-9 pr-3 text-sm outline-none ring-accent focus:ring-2"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
        >
          Close
        </button>
      </div>

      <div className="max-h-56 overflow-y-auto overscroll-contain px-2 pb-2 sm:px-4 md:px-6">
        {debounced.length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-slate-500">
            Type to search messages and file names
          </p>
        )}

        {search.isFetching && debounced.length > 0 && (
          <p className="px-2 py-4 text-center text-xs text-slate-500">
            Searching…
          </p>
        )}

        {search.isError && (
          <p className="px-2 py-4 text-center text-xs text-red-300">
            {(search.error as Error).message || "Search failed"}
          </p>
        )}

        {search.isSuccess &&
          debounced.length > 0 &&
          results.length === 0 &&
          !search.isFetching && (
            <p className="px-2 py-4 text-center text-xs text-slate-500">
              No matches for “{debounced}”
            </p>
          )}

        {results.map((message) => (
          <button
            key={message.id}
            type="button"
            onClick={() => onSelectMessage(message)}
            className="flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-white/5 active:bg-white/10"
          >
            <UserAvatar
              name={message.sender.name}
              avatarUrl={message.sender.avatar}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-white">
                  {message.sender.name}
                </span>
                <span className="shrink-0 text-[10px] text-slate-500">
                  {formatConversationListTime(message.createdAt)}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">
                {previewSnippet(message, debounced)}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function previewSnippet(message: MessageDto, query: string): string {
  if (message.deletedAt) return "Message deleted";
  if (message.type === "IMAGE") {
    return message.content.trim()
      ? `📷 ${message.content}`
      : "📷 Photo";
  }
  if (message.type === "FILE") {
    return `📎 ${message.attachmentName || "File"}`;
  }

  const text = message.content.replace(/\s+/g, " ").trim();
  if (!text) return "Message";

  const lower = text.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx < 0) {
    return text.length > 120 ? `${text.slice(0, 120)}…` : text;
  }

  const start = Math.max(0, idx - 24);
  const end = Math.min(text.length, idx + query.length + 48);
  const slice = `${start > 0 ? "…" : ""}${text.slice(start, end)}${
    end < text.length ? "…" : ""
  }`;
  return slice;
}
