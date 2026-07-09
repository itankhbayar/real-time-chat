/** Conversation room naming — never use user-based rooms for chat delivery. */
export function conversationRoom(conversationId: string): string {
  return `conversation:${conversationId}`;
}
