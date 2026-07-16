import type { ConversationDto, PublicUser } from "@chat/shared";

/** Display title for sidebar/header. */
export function getConversationTitle(
  conversation: ConversationDto,
  currentUserId: string,
): string {
  if (conversation.type === "GROUP") {
    return conversation.name?.trim() || "Group chat";
  }

  const peer = conversation.members.find(
    (member) => member.userId !== currentUserId,
  );
  return peer?.user.name ?? "Direct message";
}

export function getConversationPeer(
  conversation: ConversationDto,
  currentUserId: string,
): PublicUser | null {
  if (conversation.type !== "DIRECT") return null;
  return (
    conversation.members.find((member) => member.userId !== currentUserId)
      ?.user ?? null
  );
}

/** Other members' display names for group subtitles (excludes viewer). */
export function getGroupMemberNames(
  conversation: ConversationDto,
  currentUserId: string,
  limit = 3,
): string {
  const names = conversation.members
    .filter((m) => m.userId !== currentUserId)
    .map((m) => m.user.name)
    .filter(Boolean);

  if (names.length === 0) {
    return `${conversation.members.length} members`;
  }

  if (names.length <= limit) {
    return names.join(", ");
  }

  const shown = names.slice(0, limit).join(", ");
  return `${shown} +${names.length - limit}`;
}

export function getConversationInitials(title: string): string {
  const parts = title.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    const first = parts[0] ?? "";
    return first.slice(0, 2).toUpperCase();
  }
  const a = parts[0]?.[0] ?? "";
  const b = parts[1]?.[0] ?? "";
  return `${a}${b}`.toUpperCase();
}

/**
 * Whether at least one other member has read up to this message timestamp.
 * Used for "Seen" on the sender's own messages.
 */
export function isMessageSeenByOthers(
  conversation: ConversationDto | null | undefined,
  messageCreatedAt: string,
  senderId: string,
): boolean {
  if (!conversation) return false;
  const messageTime = new Date(messageCreatedAt).getTime();
  if (Number.isNaN(messageTime)) return false;

  return conversation.members.some((member) => {
    if (member.userId === senderId) return false;
    if (!member.lastReadAt) return false;
    return new Date(member.lastReadAt).getTime() >= messageTime;
  });
}
