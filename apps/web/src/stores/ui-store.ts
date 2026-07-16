import { create } from "zustand";

type UiState = {
  selectedConversationId: string | null;
  sidebarOpen: boolean;
  newDmOpen: boolean;
  newGroupOpen: boolean;
  profileOpen: boolean;
  setSelectedConversationId: (id: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setNewDmOpen: (open: boolean) => void;
  setNewGroupOpen: (open: boolean) => void;
  setProfileOpen: (open: boolean) => void;
};

/**
 * UI-only state (selection, drawers, modals).
 * Server data lives in React Query.
 */
export const useUiStore = create<UiState>((set) => ({
  selectedConversationId: null,
  // Mobile uses list/chat view swap; sidebarOpen kept for any remaining callers.
  sidebarOpen: false,
  newDmOpen: false,
  newGroupOpen: false,
  profileOpen: false,
  setSelectedConversationId: (id) => set({ selectedConversationId: id }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setNewDmOpen: (open) => set({ newDmOpen: open }),
  setNewGroupOpen: (open) => set({ newGroupOpen: open }),
  setProfileOpen: (open) => set({ profileOpen: open }),
}));
