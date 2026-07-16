"use client";

import { useEffect, type ReactNode } from "react";
import { api } from "@/lib/api";
import { readStoredAuth } from "@/lib/auth-storage";
import { useAuthStore } from "@/stores/auth-store";

/**
 * Hydrates the auth store from localStorage, then validates the session.
 * If the access token is expired, the API client will refresh via cookie and
 * we re-sync the store so search/chat keep working.
 */
export function AuthBootstrap({ children }: { children: ReactNode }) {
  const hydrate = useAuthStore((s) => s.hydrate);
  const hydrated = useAuthStore((s) => s.hydrated);
  const setSession = useAuthStore((s) => s.setSession);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated || !accessToken) return;

    let cancelled = false;

    void (async () => {
      try {
        // Triggers 401 → refresh cookie retry inside the API client when needed.
        await api.me();
        if (cancelled) return;

        // Re-read storage in case refresh rotated the access token.
        const stored = readStoredAuth();
        if (stored) {
          setSession(stored);
        }
      } catch {
        // Session is dead — clear so RequireAuth can send user to login.
        if (cancelled) return;
        const stored = readStoredAuth();
        if (!stored) {
          useAuthStore.setState({
            accessToken: null,
            user: null,
            hydrated: true,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, setSession]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface text-slate-400">
        Loading…
      </div>
    );
  }

  return children;
}
