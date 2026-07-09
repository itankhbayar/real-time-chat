"use client";

import type { ConversationDto } from "@chat/shared";
import {
  getConversationPeer,
  getConversationTitle,
} from "@/lib/conversation-utils";
import { useAuthStore } from "@/stores/auth-store";
import { usePresenceStore } from "@/stores/presence-store";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ConnectionStatus } from "./connection-status";

type ChatHeaderProps = {
  conversation: ConversationDto | null;
};

export function ChatHeader({ conversation }: ChatHeaderProps) {
  const currentUserId = useAuthStore((s) => s.user?.id) ?? "";
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const isOnline = usePresenceStore((s) => s.isOnline);

  if (!conversation) {
    return (
      <header className="flex h-14 items-center justify-between border-b border-surface-border px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-md p-2 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Toggle sidebar"
          >
            ☰
          </button>
          <span className="text-sm text-slate-400">Select a conversation</span>
        </div>
        <ConnectionStatus />
      </header>
    );
  }

  const title = getConversationTitle(conversation, currentUserId);
  const peer = getConversationPeer(conversation, currentUserId);
  const online = peer ? isOnline(peer.id) : false;

  const subtitle =
    conversation.type === "DIRECT"
      ? online
        ? "Online"
        : "Offline"
      : `${conversation.members.length} members`;

  return (
    <header className="flex h-14 items-center justify-between border-b border-surface-border px-4 shadow-sm">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={toggleSidebar}
          className="rounded-md p-2 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
          aria-label="Toggle sidebar"
        >
          ☰
        </button>
        <UserAvatar
          name={title}
          avatarUrl={peer?.avatar}
          online={online}
          showStatus={conversation.type === "DIRECT"}
          size="sm"
        />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-white">{title}</h2>
          <p
            className={`text-xs ${
              conversation.type === "DIRECT" && online
                ? "text-emerald-400"
                : "text-slate-500"
            }`}
          >
            {subtitle}
          </p>
        </div>
      </div>
      <ConnectionStatus />
    </header>
  );
}
