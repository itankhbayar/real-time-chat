"use client";

import {
  formatMessageTime,
  type ChatMessage,
} from "@/lib/message-utils";
import { UserAvatar } from "@/components/ui/user-avatar";

type MessageItemProps = {
  message: ChatMessage;
  showHeader: boolean;
};

export function MessageItem({ message, showHeader }: MessageItemProps) {
  const failed = message.status === "failed";
  const sending = message.status === "sending";

  return (
    <div
      className={`group relative flex gap-3 px-4 py-0.5 hover:bg-white/[0.02] ${
        showHeader ? "mt-3 pt-1" : ""
      }`}
    >
      {showHeader ? (
        <UserAvatar
          name={message.sender.name}
          avatarUrl={message.sender.avatar}
          size="md"
        />
      ) : (
        <div className="w-10 shrink-0 text-center text-[10px] text-transparent group-hover:text-slate-500">
          {formatMessageTime(message.createdAt)}
        </div>
      )}

      <div className="min-w-0 flex-1">
        {showHeader && (
          <div className="mb-0.5 flex items-baseline gap-2">
            <span className="text-sm font-semibold text-white">
              {message.sender.name}
            </span>
            <span className="text-xs text-slate-500">
              {formatMessageTime(message.createdAt)}
            </span>
          </div>
        )}
        <p
          className={`whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-200 ${
            sending ? "opacity-60" : ""
          } ${failed ? "text-red-300" : ""}`}
        >
          {message.content}
          {failed && (
            <span className="ml-2 text-xs text-red-400">Failed to send</span>
          )}
          {sending && (
            <span className="ml-2 text-xs text-slate-500">Sending…</span>
          )}
        </p>
      </div>
    </div>
  );
}
