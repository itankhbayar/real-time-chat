"use client";

import { useUiStore } from "@/stores/ui-store";
import { ConversationSidebar } from "./conversation-sidebar";
import { ChatPanel } from "./chat-panel";
import { NewDmModal } from "./new-dm-modal";
import { NewGroupModal } from "./new-group-modal";
import { ProfileModal } from "./profile-modal";

/**
 * Desktop: sidebar + chat side-by-side.
 * Mobile: Instagram-style — conversation list OR chat (not both).
 */
export function ChatShell() {
  const selectedId = useUiStore((s) => s.selectedConversationId);
  const showChat = Boolean(selectedId);

  return (
    <div className="flex h-dvh max-h-dvh overflow-hidden bg-surface safe-pt safe-px">
      {/* Conversation list — full width on mobile when no chat selected */}
      <div
        className={`h-full min-h-0 shrink-0 ${
          showChat ? "hidden lg:flex" : "flex w-full"
        } lg:w-auto`}
      >
        <ConversationSidebar />
      </div>

      {/* Chat panel — full width on mobile when a conversation is open */}
      <div
        className={`min-h-0 min-w-0 flex-1 flex-col ${
          showChat ? "flex" : "hidden lg:flex"
        }`}
      >
        <ChatPanel />
      </div>

      <NewDmModal />
      <NewGroupModal />
      <ProfileModal />
    </div>
  );
}
