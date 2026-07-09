import { create } from "zustand";

type PresenceState = {
  onlineUserIds: Set<string>;
  setOnline: (userId: string) => void;
  setOffline: (userId: string) => void;
  isOnline: (userId: string) => boolean;
  reset: () => void;
};

/** Ephemeral presence from socket events — not server-fetched state. */
export const usePresenceStore = create<PresenceState>((set, get) => ({
  onlineUserIds: new Set(),
  setOnline: (userId) =>
    set((state) => {
      const next = new Set(state.onlineUserIds);
      next.add(userId);
      return { onlineUserIds: next };
    }),
  setOffline: (userId) =>
    set((state) => {
      const next = new Set(state.onlineUserIds);
      next.delete(userId);
      return { onlineUserIds: next };
    }),
  isOnline: (userId) => get().onlineUserIds.has(userId),
  reset: () => set({ onlineUserIds: new Set() }),
}));
