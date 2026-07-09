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
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);
  const setNewDmOpen = useUiStore((s) => s.setNewDmOpen);

  const conversations = useMemo(
    () => data?.conversations ?? [],
    [data?.conversations],
  );

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-surface-border bg-[#0c1017] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-surface-border px-4">
          <div>
            <p className="text-sm font-semibold text-white">Messages</p>
            <ConnectionStatus />
          </div>
          <button
            type="button"
            onClick={() => setNewDmOpen(true)}
            className="rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            New DM
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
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
                className="mt-2 text-xs text-accent hover:underline"
              >
                Retry
              </button>
            </div>
          )}
          {!isLoading && !isError && conversations.length === 0 && (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-slate-300">No conversations yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Start a direct message to begin chatting.
              </p>
              <button
                type="button"
                onClick={() => setNewDmOpen(true)}
                className="mt-4 text-sm text-accent hover:underline"
              >
                Find someone
              </button>
            </div>
          )}
          {conversations.map((conversation) => (
            <ConversationListItem
              key={conversation.id}
              conversation={conversation}
              selected={conversation.id === selectedId}
              onSelect={() => {
                setSelected(conversation.id);
                setSidebarOpen(false);
              }}
            />
          ))}
        </div>

        <div className="border-t border-surface-border p-3">
          <div className="flex items-center gap-3">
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
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
            >
              Log out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
