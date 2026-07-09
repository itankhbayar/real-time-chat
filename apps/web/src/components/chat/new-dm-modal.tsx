"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PublicUser } from "@chat/shared";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useCreateDirectConversation } from "@/hooks/use-conversations";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";

export function NewDmModal() {
  const open = useUiStore((s) => s.newDmOpen);
  const setOpen = useUiStore((s) => s.setNewDmOpen);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const createDirect = useCreateDirectConversation();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const search = useQuery({
    queryKey: queryKeys.userSearch(debounced),
    queryFn: () => api.searchUsers(debounced),
    enabled: open && debounced.length >= 1,
  });

  if (!open) return null;

  async function selectUser(user: PublicUser) {
    await createDirect.mutateAsync(user.id);
    setQ("");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh]">
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="New direct message"
      >
        <div className="flex items-center justify-between border-b border-surface-border px-4 py-3">
          <h3 className="text-sm font-semibold text-white">New message</h3>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md px-2 py-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Esc
          </button>
        </div>

        <div className="p-4">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people by name or email…"
            className="w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm outline-none ring-accent focus:ring-2"
          />
        </div>

        <div className="max-h-72 overflow-y-auto px-2 pb-3">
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
          {search.data?.users.map((user) => (
            <button
              key={user.id}
              type="button"
              disabled={createDirect.isPending}
              onClick={() => void selectUser(user)}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/5 disabled:opacity-50"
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
          {search.isSuccess &&
            debounced.length > 0 &&
            search.data.users.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-slate-500">
                No users found.
              </p>
            )}
          {createDirect.isError && (
            <p className="px-3 py-2 text-center text-sm text-red-300">
              {(createDirect.error as Error).message}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        className="absolute inset-0 -z-10 cursor-default"
        aria-label="Close"
        onClick={() => setOpen(false)}
      />
    </div>
  );
}
