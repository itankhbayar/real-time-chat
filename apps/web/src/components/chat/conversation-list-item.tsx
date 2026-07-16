"use client";

import type { ConversationDto } from "@chat/shared";
import {
  getConversationPeer,
  getConversationTitle,
} from "@/lib/conversation-utils";
import {
  formatConversationListTime,
  formatLastMessagePreview,
} from "@/lib/message-utils";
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
  const unread = conversation.unreadCount ?? 0;
  const hasUnread = unread > 0 && !selected;
  const isGroup = conversation.type === "GROUP";
  const lastMessage = conversation.lastMessage ?? null;

  const preview = formatLastMessagePreview(
    lastMessage,
    currentUserId,
    isGroup,
  );
  const timeLabel = lastMessage
    ? formatConversationListTime(lastMessage.createdAt)
    : "";

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex min-h-[64px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition active:scale-[0.99] ${
        selected
          ? "bg-accent/20 text-white"
          : "text-slate-300 hover:bg-white/5 hover:text-white active:bg-white/10"
      }`}
    >
      {isGroup ? (
        <GroupAvatarStack conversation={conversation} title={title} />
      ) : (
        <UserAvatar
          name={title}
          avatarUrl={peer?.avatar}
          online={online}
          showStatus
          size="md"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`min-w-0 truncate text-[15px] ${
              hasUnread ? "font-semibold text-white" : "font-medium"
            }`}
          >
            {title}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            {timeLabel && (
              <span
                className={`text-[11px] ${
                  hasUnread ? "font-medium text-accent" : "text-slate-500"
                }`}
              >
                {timeLabel}
              </span>
            )}
            {hasUnread && (
              <span
                className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
                aria-label={`${unread} unread`}
              >
                {unread > 99 ? "99+" : unread}
              </span>
            )}
          </div>
        </div>
        <div className="mt-0.5 flex items-center gap-1.5">
          {isGroup && (
            <span className="shrink-0 rounded bg-white/5 px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide text-slate-500">
              Group
            </span>
          )}
          <p
            className={`min-w-0 flex-1 truncate text-xs ${
              hasUnread ? "font-medium text-slate-200" : "text-slate-500"
            }`}
          >
            {preview}
          </p>
        </div>
      </div>
    </button>
  );
}

/** Compact stacked avatars for group rows. */
function GroupAvatarStack({
  conversation,
  title,
}: {
  conversation: ConversationDto;
  title: string;
}) {
  const faces = conversation.members.slice(0, 2).map((m) => m.user);
  const extra = conversation.members.length - faces.length;

  if (faces.length === 0) {
    return <UserAvatar name={title} size="md" />;
  }

  if (faces.length === 1) {
    return (
      <UserAvatar
        name={faces[0]!.name}
        avatarUrl={faces[0]!.avatar}
        size="md"
      />
    );
  }

  return (
    <div className="relative h-10 w-10 shrink-0">
      <div className="absolute left-0 top-0 scale-90">
        <UserAvatar
          name={faces[0]!.name}
          avatarUrl={faces[0]!.avatar}
          size="sm"
        />
      </div>
      <div className="absolute bottom-0 right-0 scale-90 rounded-full ring-2 ring-[#0c1017]">
        <UserAvatar
          name={faces[1]!.name}
          avatarUrl={faces[1]!.avatar}
          size="sm"
        />
      </div>
      {extra > 0 && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-surface-border px-0.5 text-[9px] font-bold text-slate-200">
          +{extra}
        </span>
      )}
    </div>
  );
}
