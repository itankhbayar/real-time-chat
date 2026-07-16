"use client";

import type { ConversationDto } from "@chat/shared";
import {
  getConversationPeer,
  getConversationTitle,
  getGroupMemberNames,
} from "@/lib/conversation-utils";
import { useAuthStore } from "@/stores/auth-store";
import { usePresenceStore } from "@/stores/presence-store";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ConnectionStatus } from "./connection-status";

type ChatHeaderProps = {
  conversation: ConversationDto | null;
  searchOpen?: boolean;
  onToggleSearch?: () => void;
};

export function ChatHeader({
  conversation,
  searchOpen = false,
  onToggleSearch,
}: ChatHeaderProps) {
  const currentUserId = useAuthStore((s) => s.user?.id) ?? "";
  const setSelected = useUiStore((s) => s.setSelectedConversationId);
  const isOnline = usePresenceStore((s) => s.isOnline);

  if (!conversation) {
    return (
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-surface-border px-3 sm:px-6 md:px-8">
        <span className="text-sm text-slate-400">Select a conversation</span>
        <ConnectionStatus />
      </header>
    );
  }

  const title = getConversationTitle(conversation, currentUserId);
  const peer = getConversationPeer(conversation, currentUserId);
  const online = peer ? isOnline(peer.id) : false;
  const isGroup = conversation.type === "GROUP";

  const subtitle = isGroup
    ? `${conversation.members.length} members · ${getGroupMemberNames(conversation, currentUserId, 4)}`
    : online
      ? "Online"
      : "Offline";

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-surface-border px-3 shadow-sm sm:px-6 md:px-8">
      <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/5 hover:text-white active:bg-white/10 lg:hidden"
          aria-label="Back to conversations"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <UserAvatar
          name={title}
          avatarUrl={isGroup ? null : peer?.avatar}
          online={online}
          showStatus={!isGroup}
          size="sm"
        />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-white">{title}</h2>
          <p
            className={`truncate text-xs ${
              !isGroup && online ? "text-emerald-400" : "text-slate-500"
            }`}
            title={subtitle}
          >
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onToggleSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
              searchOpen
                ? "bg-accent/20 text-accent"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
            aria-label={searchOpen ? "Close search" : "Search messages"}
            title="Search in chat"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3-3" strokeLinecap="round" />
            </svg>
          </button>
        )}
        <div className="hidden sm:block">
          <ConnectionStatus />
        </div>
      </div>
    </header>
  );
}
