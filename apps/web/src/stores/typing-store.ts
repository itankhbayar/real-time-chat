import { create } from "zustand";

type TypingState = {
  /** conversationId → userIds currently typing */
  typingByConversation: Record<string, string[]>;
  start: (conversationId: string, userId: string) => void;
  stop: (conversationId: string, userId: string) => void;
  getTypers: (conversationId: string, excludeUserId?: string) => string[];
  reset: () => void;
};

export const useTypingStore = create<TypingState>((set, get) => ({
  typingByConversation: {},
  start: (conversationId, userId) =>
    set((state) => {
      const current = state.typingByConversation[conversationId] ?? [];
      if (current.includes(userId)) return state;
      return {
        typingByConversation: {
          ...state.typingByConversation,
          [conversationId]: [...current, userId],
        },
      };
    }),
  stop: (conversationId, userId) =>
    set((state) => {
      const current = state.typingByConversation[conversationId] ?? [];
      const next = current.filter((id) => id !== userId);
      const typingByConversation = { ...state.typingByConversation };
      if (next.length === 0) {
        delete typingByConversation[conversationId];
      } else {
        typingByConversation[conversationId] = next;
      }
      return { typingByConversation };
    }),
  getTypers: (conversationId, excludeUserId) => {
    const list = get().typingByConversation[conversationId] ?? [];
    return excludeUserId
      ? list.filter((id) => id !== excludeUserId)
      : list;
  },
  reset: () => set({ typingByConversation: {} }),
}));
