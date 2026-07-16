import type { MessageDto, MessageType, PublicUser } from "@chat/shared";

/** Client-side message that may still be optimistic / failed. */
export type ChatMessage = MessageDto & {
  clientId?: string;
  status?: "sending" | "sent" | "failed";
  /** Local object URL for optimistic image preview before server URL is ready. */
  localPreviewUrl?: string;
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

/** Compact relative time for conversation list (e.g. 2m, Yesterday). */
export function formatConversationListTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);

  if (diffSec < 60) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  if (diffHour < 24 && date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "2-digit",
  });
}

function attachmentPreviewLabel(message: {
  type?: MessageType;
  content?: string;
  attachmentName?: string | null;
  deletedAt?: string | null;
}): string {
  if (message.deletedAt) return "Message deleted";
  if (message.type === "IMAGE") {
    const caption = message.content?.trim();
    return caption ? `📷 ${caption}` : "📷 Photo";
  }
  if (message.type === "FILE") {
    const name = message.attachmentName?.trim();
    return name ? `📎 ${name}` : "📎 File";
  }
  return "";
}

/** Sidebar preview: "You: hi" / "Alice: hello" / attachment labels. */
export function formatLastMessagePreview(
  lastMessage: {
    content: string;
    type?: MessageType;
    attachmentName?: string | null;
    deletedAt?: string | null;
    sender: { id: string; name: string };
  } | null | undefined,
  currentUserId: string,
  isGroup: boolean,
): string {
  if (!lastMessage) return "No messages yet";

  if (lastMessage.deletedAt) {
    return "Message deleted";
  }

  const attachmentLabel = attachmentPreviewLabel(lastMessage);
  const text = lastMessage.content.replace(/\s+/g, " ").trim();
  const body =
    attachmentLabel ||
    (text.length > 80 ? `${text.slice(0, 80)}…` : text) ||
    "Message";

  const isOwn = lastMessage.sender.id === currentUserId;

  if (isOwn) {
    return `You: ${body}`;
  }

  if (isGroup) {
    const first = lastMessage.sender.name.trim().split(/\s+/)[0] || "Someone";
    return `${first}: ${body}`;
  }

  return body;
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

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createOptimisticMessage(params: {
  conversationId: string;
  content: string;
  sender: PublicUser;
  clientId: string;
  type?: MessageType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMime?: string | null;
  attachmentSize?: number | null;
  localPreviewUrl?: string;
}): ChatMessage {
  return {
    id: params.clientId,
    clientId: params.clientId,
    conversationId: params.conversationId,
    content: params.content,
    type: params.type ?? "TEXT",
    attachmentUrl: params.attachmentUrl ?? null,
    attachmentName: params.attachmentName ?? null,
    attachmentMime: params.attachmentMime ?? null,
    attachmentSize: params.attachmentSize ?? null,
    editedAt: null,
    deletedAt: null,
    createdAt: new Date().toISOString(),
    sender: params.sender,
    status: "sending",
    localPreviewUrl: params.localPreviewUrl,
  };
}
