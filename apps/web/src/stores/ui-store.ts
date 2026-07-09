import { create } from "zustand";

type UiState = {
  selectedConversationId: string | null;
  sidebarOpen: boolean;
  newDmOpen: boolean;
  setSelectedConversationId: (id: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setNewDmOpen: (open: boolean) => void;
};

/**
 * UI-only state (selection, drawers, modals).
 * Server data lives in React Query.
 */
export const useUiStore = create<UiState>((set) => ({
  selectedConversationId: null,
  sidebarOpen: true,
  newDmOpen: false,
  setSelectedConversationId: (id) => set({ selectedConversationId: id }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setNewDmOpen: (open) => set({ newDmOpen: open }),
}));
