"use client";

import { useMemo } from "react";
import { useConversations } from "@/hooks/use-conversations";
import { useMessages, useSendMessage } from "@/hooks/use-messages";
import { useUiStore } from "@/stores/ui-store";
import { ChatHeader } from "./chat-header";
import { MessageList } from "./message-list";
import { MessageComposer } from "./message-composer";
import { TypingIndicator } from "./typing-indicator";
import { useSocketStatus } from "@/hooks/use-socket-status";

export function ChatPanel() {
  const selectedId = useUiStore((s) => s.selectedConversationId);
  const { data } = useConversations();
  const socketStatus = useSocketStatus();

  const conversation = useMemo(
    () => data?.conversations.find((c) => c.id === selectedId) ?? null,
    [data?.conversations, selectedId],
  );

  const {
    messages,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useMessages(selectedId);

  const sendMessage = useSendMessage(selectedId);

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-surface">
      <ChatHeader conversation={conversation} />
      {selectedId ? (
        <>
          <MessageList
            messages={messages}
            isLoading={isLoading}
            isFetchingNextPage={isFetchingNextPage}
            hasNextPage={Boolean(hasNextPage)}
            fetchNextPage={() => {
              void fetchNextPage();
            }}
          />
          <TypingIndicator conversation={conversation} />
          <MessageComposer
            conversationId={selectedId}
            disabled={socketStatus === "disconnected"}
            onSend={sendMessage}
          />
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/20 text-2xl">
            💬
          </div>
          <h2 className="text-xl font-semibold text-white">
            Welcome to Real-Time Chat
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Pick a conversation from the sidebar or start a new direct message.
            Messages sync live over Socket.io with optimistic send and auto
            reconnect.
          </p>
        </div>
      )}
    </section>
  );
}
