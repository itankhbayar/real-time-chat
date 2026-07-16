"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PublicUser } from "@chat/shared";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useCreateGroupConversation } from "@/hooks/use-conversations";
import { useAuthStore } from "@/stores/auth-store";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";

/**
 * Create a GROUP conversation: name + multi-select members via user search.
 * Creator is always included by the API.
 */
export function NewGroupModal() {
  const open = useUiStore((s) => s.newGroupOpen);
  const setOpen = useUiStore((s) => s.setNewGroupOpen);
  const currentUser = useAuthStore((s) => s.user);
  const [name, setName] = useState("");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [selected, setSelected] = useState<PublicUser[]>([]);
  const createGroup = useCreateGroupConversation();

  useEffect(() => {
    if (!open) {
      setName("");
      setQ("");
      setDebounced("");
      setSelected([]);
      createGroup.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on close
  }, [open]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const search = useQuery({
    queryKey: queryKeys.userSearch(`group:${debounced}`),
    queryFn: () => api.searchUsers(debounced),
    enabled: open && debounced.length >= 1,
    staleTime: 0,
    gcTime: 30_000,
    retry: 1,
  });

  const selectedIds = useMemo(
    () => new Set(selected.map((u) => u.id)),
    [selected],
  );

  const users = useMemo(() => {
    const list = search.data?.users ?? [];
    // Keep already-selected users visible even if not in this search page.
    return list.filter((u) => !selectedIds.has(u.id));
  }, [search.data?.users, selectedIds]);

  const matchesSelf = useMemo(() => {
    if (!currentUser || debounced.length === 0) return false;
    const needle = debounced.toLowerCase();
    return (
      currentUser.name.toLowerCase().includes(needle) ||
      currentUser.email.toLowerCase().includes(needle)
    );
  }, [currentUser, debounced]);

  if (!open) return null;

  function close() {
    createGroup.reset();
    setOpen(false);
  }

  function toggleUser(user: PublicUser) {
    setSelected((prev) => {
      if (prev.some((u) => u.id === user.id)) {
        return prev.filter((u) => u.id !== user.id);
      }
      if (prev.length >= 49) return prev;
      return [...prev, user];
    });
  }

  function removeUser(userId: string) {
    setSelected((prev) => prev.filter((u) => u.id !== userId));
  }

  async function onCreate() {
    const trimmed = name.trim();
    if (!trimmed || selected.length === 0) return;
    await createGroup.mutateAsync({
      name: trimmed,
      memberIds: selected.map((u) => u.id),
    });
  }

  const canCreate =
    name.trim().length > 0 && selected.length >= 1 && !createGroup.isPending;

  const showEmpty =
    search.isSuccess &&
    debounced.length > 0 &&
    users.length === 0 &&
    !search.isFetching;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-start sm:px-4 sm:pt-[8vh]"
      onClick={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-surface-border bg-surface-elevated shadow-2xl sm:max-h-[85vh] sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="New group"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2 sm:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-slate-600" />
        </div>

        <div className="flex items-center justify-between border-b border-surface-border px-4 py-3">
          <h3 className="text-sm font-semibold text-white">New group</h3>
          <button
            type="button"
            onClick={close}
            className="flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="space-y-3 border-b border-surface-border p-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-400">
              Group name
            </span>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Weekend trip"
              maxLength={100}
              className="input-touch w-full rounded-xl border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
            />
          </label>

          {selected.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selected.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => removeUser(user.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent/20 py-1 pl-1 pr-2 text-xs text-white hover:bg-accent/30"
                  title={`Remove ${user.name}`}
                >
                  <UserAvatar
                    name={user.name}
                    avatarUrl={user.avatar}
                    size="sm"
                  />
                  <span className="max-w-[7rem] truncate">{user.name}</span>
                  <span className="text-slate-400" aria-hidden>
                    ×
                  </span>
                </button>
              ))}
            </div>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-400">
              Add people ({selected.length}/49)
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name or email…"
              enterKeyHint="search"
              className="input-touch w-full rounded-xl border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
            />
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
          {debounced.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-slate-500">
              Search and tap people to add them to the group.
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
              onClick={() => toggleUser(user)}
              className="flex min-h-[56px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/5 active:bg-white/10"
            >
              <UserAvatar name={user.name} avatarUrl={user.avatar} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-white">
                  {user.name}
                </p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-surface-border text-xs text-slate-400">
                +
              </span>
            </button>
          ))}

          {showEmpty && (
            <div className="px-3 py-6 text-center">
              {matchesSelf ? (
                <p className="text-sm text-slate-400">
                  You&apos;re already in the group as the creator.
                </p>
              ) : (
                <p className="text-sm text-slate-400">No users found.</p>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-surface-border p-4 safe-pb">
          {createGroup.isError && (
            <p className="mb-2 text-center text-sm text-red-300">
              {(createGroup.error as Error).message}
            </p>
          )}
          <button
            type="button"
            disabled={!canCreate}
            onClick={() => void onCreate()}
            className="min-h-11 w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {createGroup.isPending
              ? "Creating…"
              : selected.length === 0
                ? "Add at least one person"
                : !name.trim()
                  ? "Enter a group name"
                  : `Create group · ${selected.length + 1} members`}
          </button>
        </div>
      </div>
    </div>
  );
}
