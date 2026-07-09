"use client";

import { ConversationSidebar } from "./conversation-sidebar";
import { ChatPanel } from "./chat-panel";
import { NewDmModal } from "./new-dm-modal";

export function ChatShell() {
  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      <ConversationSidebar />
      <ChatPanel />
      <NewDmModal />
    </div>
  );
}
