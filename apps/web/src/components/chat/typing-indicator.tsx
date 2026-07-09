"use client";

import type { ConversationDto } from "@chat/shared";
import { useTypingUsers } from "@/hooks/use-typing";

type TypingIndicatorProps = {
  conversation: ConversationDto | null;
};

export function TypingIndicator({ conversation }: TypingIndicatorProps) {
  const typerIds = useTypingUsers(conversation?.id ?? null);

  if (!conversation || typerIds.length === 0) {
    return <div className="h-5 px-4" />;
  }

  const names = typerIds
    .map(
      (id) =>
        conversation.members.find((m) => m.userId === id)?.user.name ?? "Someone",
    )
    .slice(0, 3);

  let label: string;
  if (names.length === 1) {
    label = `${names[0]} is typing…`;
  } else if (names.length === 2) {
    label = `${names[0]} and ${names[1]} are typing…`;
  } else {
    label = "Several people are typing…";
  }

  return (
    <div className="flex h-5 items-center gap-2 px-4 text-xs text-slate-400">
      <span className="flex gap-0.5">
        <span className="h-1 w-1 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
        <span className="h-1 w-1 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.1s]" />
        <span className="h-1 w-1 animate-bounce rounded-full bg-slate-400" />
      </span>
      {label}
    </div>
  );
}
