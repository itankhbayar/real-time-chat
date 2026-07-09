"use client";

import { RequireAuth } from "@/components/auth/require-auth";
import { ChatShell } from "@/components/chat/chat-shell";

export default function ChatPage() {
  return (
    <RequireAuth>
      <ChatShell />
    </RequireAuth>
  );
}
