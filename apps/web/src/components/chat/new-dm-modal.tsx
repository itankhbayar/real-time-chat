"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PublicUser } from "@chat/shared";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useCreateDirectConversation } from "@/hooks/use-conversations";
import { useAuthStore } from "@/stores/auth-store";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";

export function NewDmModal() {
  const open = useUiStore((s) => s.newDmOpen);
  const setOpen = useUiStore((s) => s.setNewDmOpen);
  const currentUser = useAuthStore((s) => s.user);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const createDirect = useCreateDirectConversation();

  useEffect(() => {
    if (!open) {
      setQ("");
      setDebounced("");
    }
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  // Lock body scroll while modal is open (mobile).
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const search = useQuery({
    queryKey: queryKeys.userSearch(debounced),
    queryFn: () => api.searchUsers(debounced),
    enabled: open && debounced.length >= 1,
    staleTime: 0,
    gcTime: 30_000,
    retry: 1,
  });

  const matchesSelf = useMemo(() => {
    if (!currentUser || debounced.length === 0) return false;
    const needle = debounced.toLowerCase();
    return (
      currentUser.name.toLowerCase().includes(needle) ||
      currentUser.email.toLowerCase().includes(needle)
    );
  }, [currentUser, debounced]);

  if (!open) return null;

  async function selectUser(user: PublicUser) {
    await createDirect.mutateAsync(user.id);
  }

  function close() {
    createDirect.reset();
    setOpen(false);
  }

  const users = search.data?.users ?? [];
  const showEmpty =
    search.isSuccess &&
    debounced.length > 0 &&
    users.length === 0 &&
    !search.isFetching;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-start sm:px-4 sm:pt-[10vh]"
      onClick={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-surface-border bg-surface-elevated shadow-2xl sm:max-h-[80vh] sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="New direct message"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2 sm:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-slate-600" />
        </div>

        <div className="flex items-center justify-between border-b border-surface-border px-4 py-3">
          <h3 className="text-sm font-semibold text-white">New message</h3>
          <button
            type="button"
            onClick={close}
            className="flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="p-4">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email…"
            enterKeyHint="search"
            className="input-touch w-full rounded-xl border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
          />
          <p className="mt-2 text-xs text-slate-500">
            Only registered users appear. You cannot message yourself.
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4 safe-pb">
          {debounced.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-slate-500">
              Type a name or email to find someone.
            </p>
          )}

          {search.isFetching && (
            <p className="px-3 py-4 text-center text-sm text-slate-500">
              Searching…
            </p>
          )}

          {search.isError && debounced.length > 0 && !search.isFetching && (
            <div className="px-3 py-6 text-center">
              <p className="text-sm text-red-300">
                {(search.error as Error).message || "Search failed"}
              </p>
              <button
                type="button"
                onClick={() => void search.refetch()}
                className="mt-2 min-h-10 text-sm text-accent hover:underline"
              >
                Retry
              </button>
            </div>
          )}

          {users.map((user) => (
            <button
              key={user.id}
              type="button"
              disabled={createDirect.isPending}
              onClick={() => void selectUser(user)}
              className="flex min-h-[56px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/5 active:bg-white/10 disabled:opacity-50"
            >
              <UserAvatar name={user.name} avatarUrl={user.avatar} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  {user.name}
                </p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
            </button>
          ))}

          {showEmpty && (
            <div className="px-3 py-6 text-center">
              {matchesSelf ? (
                <>
                  <p className="text-sm text-slate-300">
                    That looks like your account
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Search for the other person&apos;s name or email instead.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-slate-300">No users found</p>
                  <p className="mt-1 text-xs text-slate-500">
                    They need to register first. Try the exact name or email
                    they used when signing up.
                  </p>
                </>
              )}
            </div>
          )}

          {createDirect.isError && (
            <p className="px-3 py-2 text-center text-sm text-red-300">
              {(createDirect.error as Error).message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
