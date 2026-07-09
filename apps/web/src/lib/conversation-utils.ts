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
