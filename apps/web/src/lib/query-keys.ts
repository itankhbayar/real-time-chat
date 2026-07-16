export const queryKeys = {
  conversations: ["conversations"] as const,
  conversation: (id: string) => ["conversations", id] as const,
  messages: (conversationId: string) =>
    ["messages", conversationId] as const,
  messageSearch: (conversationId: string, q: string) =>
    ["messages", conversationId, "search", q] as const,
  userSearch: (q: string) => ["users", "search", q] as const,
  me: ["me"] as const,
};
