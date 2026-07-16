"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useConversations } from "@/hooks/use-conversations";
import { useAuthStore } from "@/stores/auth-store";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ConversationListItem } from "./conversation-list-item";
import { ConnectionStatus } from "./connection-status";

export function ConversationSidebar() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { data, isLoading, isError, error, refetch } = useConversations();
  const selectedId = useUiStore((s) => s.selectedConversationId);
  const setSelected = useUiStore((s) => s.setSelectedConversationId);
  const setNewDmOpen = useUiStore((s) => s.setNewDmOpen);
  const setNewGroupOpen = useUiStore((s) => s.setNewGroupOpen);
  const setProfileOpen = useUiStore((s) => s.setProfileOpen);

  const conversations = useMemo(
    () => data?.conversations ?? [],
    [data?.conversations],
  );

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <aside className="flex h-full w-full flex-col border-r border-surface-border bg-[#0c1017] lg:w-80 lg:max-w-xs">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-surface-border px-3 sm:px-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white">Messages</p>
          <ConnectionStatus />
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setNewDmOpen(true)}
            className="rounded-lg bg-accent px-2.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover active:scale-[0.98]"
          >
            New DM
          </button>
          <button
            type="button"
            onClick={() => setNewGroupOpen(true)}
            className="rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5 active:scale-[0.98]"
          >
            Group
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {isLoading && (
          <p className="px-2 py-6 text-center text-sm text-slate-500">
            Loading conversations…
          </p>
        )}
        {isError && (
          <div className="px-2 py-4 text-center">
            <p className="text-sm text-red-300">
              {(error as Error).message || "Failed to load"}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-2 min-h-10 text-sm text-accent hover:underline"
            >
              Retry
            </button>
          </div>
        )}
        {!isLoading && !isError && conversations.length === 0 && (
          <div className="px-3 py-10 text-center">
            <p className="text-sm text-slate-300">No conversations yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Start a DM or create a group to begin chatting.
            </p>
            <div className="mt-4 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setNewDmOpen(true)}
                className="min-h-10 text-sm font-medium text-accent hover:underline"
              >
                Find someone
              </button>
              <button
                type="button"
                onClick={() => setNewGroupOpen(true)}
                className="min-h-10 text-sm font-medium text-slate-400 hover:text-white hover:underline"
              >
                Create a group
              </button>
            </div>
          </div>
        )}
        {conversations.map((conversation) => (
          <ConversationListItem
            key={conversation.id}
            conversation={conversation}
            selected={conversation.id === selectedId}
            onSelect={() => setSelected(conversation.id)}
          />
        ))}
      </div>

      <div className="shrink-0 border-t border-surface-border p-3 safe-pb">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-1 text-left hover:bg-white/5 active:bg-white/10"
            title="Edit profile"
          >
            <UserAvatar
              name={user?.name ?? "You"}
              avatarUrl={user?.avatar}
              size="sm"
              online
              showStatus
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {user?.name}
              </p>
              <p className="truncate text-xs text-slate-500">{user?.email}</p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="min-h-10 shrink-0 rounded-md px-2 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white active:bg-white/10"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="min-h-10 shrink-0 rounded-md px-2 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white active:bg-white/10"
          >
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}
