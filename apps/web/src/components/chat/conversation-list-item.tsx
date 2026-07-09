"use client";

import type { ConversationDto } from "@chat/shared";
import {
  getConversationPeer,
  getConversationTitle,
} from "@/lib/conversation-utils";
import { useAuthStore } from "@/stores/auth-store";
import { usePresenceStore } from "@/stores/presence-store";
import { UserAvatar } from "@/components/ui/user-avatar";

type ConversationListItemProps = {
  conversation: ConversationDto;
  selected: boolean;
  onSelect: () => void;
};

export function ConversationListItem({
  conversation,
  selected,
  onSelect,
}: ConversationListItemProps) {
  const currentUserId = useAuthStore((s) => s.user?.id) ?? "";
  const isOnline = usePresenceStore((s) => s.isOnline);

  const title = getConversationTitle(conversation, currentUserId);
  const peer = getConversationPeer(conversation, currentUserId);
  const online = peer ? isOnline(peer.id) : false;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition ${
        selected
          ? "bg-accent/20 text-white"
          : "text-slate-300 hover:bg-white/5 hover:text-white"
      }`}
    >
      <UserAvatar
        name={title}
        avatarUrl={peer?.avatar}
        online={online}
        showStatus={conversation.type === "DIRECT"}
        size="md"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">{title}</span>
          <span className="shrink-0 text-[10px] text-slate-500">
            {conversation.type === "GROUP" ? "Group" : ""}
          </span>
        </div>
        <p className="truncate text-xs text-slate-500">
          {conversation.type === "DIRECT"
            ? online
              ? "Online"
              : "Offline"
            : `${conversation.members.length} members`}
        </p>
      </div>
    </button>
  );
}
