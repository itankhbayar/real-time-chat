import { create } from "zustand";
import type { PublicUser } from "@chat/shared";
import {
  clearStoredAuth,
  readStoredAuth,
  writeStoredAuth,
  type StoredAuth,
} from "@/lib/auth-storage";
import { api } from "@/lib/api";
import { socketClient } from "@/lib/socket";

type AuthState = {
  hydrated: boolean;
  accessToken: string | null;
  user: PublicUser | null;
  hydrate: () => void;
  setSession: (auth: StoredAuth) => void;
  updateUser: (user: PublicUser) => void;
  logout: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrated: false,
  accessToken: null,
  user: null,

  hydrate: () => {
    const stored = readStoredAuth();
    if (!stored) {
      set({
        hydrated: true,
        accessToken: null,
        user: null,
      });
      return;
    }
    set({
      hydrated: true,
      accessToken: stored.accessToken,
      user: stored.user,
    });
  },

  setSession: (auth) => {
    writeStoredAuth(auth);
    set({
      hydrated: true,
      accessToken: auth.accessToken,
      user: auth.user,
    });
  },

  updateUser: (user) => {
    const { accessToken } = get();
    if (accessToken) {
      writeStoredAuth({ accessToken, user });
    }
    set({ user });
  },

  logout: async () => {
    socketClient.disconnect();
    await api.logout();
    clearStoredAuth();
    set({
      accessToken: null,
      user: null,
      hydrated: true,
    });
  },
}));
