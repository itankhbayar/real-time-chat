import type { MessageDto, PublicUser } from "@chat/shared";

/** Client-side message that may still be optimistic / failed. */
export type ChatMessage = MessageDto & {
  clientId?: string;
  status?: "sending" | "sent" | "failed";
};

export type MessageGroup = {
  key: string;
  sender: PublicUser;
  messages: ChatMessage[];
};

const GROUP_WINDOW_MS = 5 * 60 * 1000;

export function shouldGroupWithPrevious(
  previous: ChatMessage | undefined,
  current: ChatMessage,
): boolean {
  if (!previous) return false;
  if (previous.sender.id !== current.sender.id) return false;
  const prevTime = new Date(previous.createdAt).getTime();
  const currTime = new Date(current.createdAt).getTime();
  return Math.abs(currTime - prevTime) <= GROUP_WINDOW_MS;
}

/** Chronological (oldest → newest) messages into Discord-style groups. */
export function groupMessages(messages: ChatMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = [];

  for (const message of messages) {
    const lastGroup = groups[groups.length - 1];
    const lastMessage = lastGroup?.messages[lastGroup.messages.length - 1];

    if (lastGroup && shouldGroupWithPrevious(lastMessage, message)) {
      lastGroup.messages.push(message);
    } else {
      groups.push({
        key: message.clientId ?? message.id,
        sender: message.sender,
        messages: [message],
      });
    }
  }

  return groups;
}

export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatMessageDateDivider(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

export function isSameDay(a: string, b: string): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function createOptimisticMessage(params: {
  conversationId: string;
  content: string;
  sender: PublicUser;
  clientId: string;
}): ChatMessage {
  return {
    id: params.clientId,
    clientId: params.clientId,
    conversationId: params.conversationId,
    content: params.content,
    createdAt: new Date().toISOString(),
    sender: params.sender,
    status: "sending",
  };
}
