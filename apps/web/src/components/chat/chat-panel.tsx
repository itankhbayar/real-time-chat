"use client";

import { useEffect, useMemo, useState } from "react";
import type { MessageDto } from "@chat/shared";
import { useConversations } from "@/hooks/use-conversations";
import { useMarkConversationRead } from "@/hooks/use-mark-read";
import { useMessageActions } from "@/hooks/use-message-actions";
import { useMessages, useSendMessage } from "@/hooks/use-messages";
import { useUiStore } from "@/stores/ui-store";
import { ChatHeader } from "./chat-header";
import { MessageList } from "./message-list";
import { MessageComposer } from "./message-composer";
import { MessageSearchPanel } from "./message-search-panel";
import { TypingIndicator } from "./typing-indicator";

export function ChatPanel() {
  const selectedId = useUiStore((s) => s.selectedConversationId);
  const setNewDmOpen = useUiStore((s) => s.setNewDmOpen);
  const { data } = useConversations();

  const [searchOpen, setSearchOpen] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);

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
  const { editMessage, deleteMessage } = useMessageActions(selectedId);
  useMarkConversationRead(selectedId);

  // Reset search / highlight when switching chats.
  useEffect(() => {
    setSearchOpen(false);
    setHighlightedMessageId(null);
  }, [selectedId]);

  // Clear highlight after a short pulse so it doesn't stick forever.
  useEffect(() => {
    if (!highlightedMessageId) return;
    const t = window.setTimeout(() => setHighlightedMessageId(null), 2800);
    return () => window.clearTimeout(t);
  }, [highlightedMessageId]);

  function handleSelectSearchResult(message: MessageDto) {
    setHighlightedMessageId(message.id);
    setSearchOpen(false);
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-surface">
      <ChatHeader
        conversation={conversation}
        searchOpen={searchOpen}
        onToggleSearch={
          selectedId ? () => setSearchOpen((open) => !open) : undefined
        }
      />
      {selectedId ? (
        <>
          <MessageSearchPanel
            conversationId={selectedId}
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            onSelectMessage={handleSelectSearchResult}
          />
          <MessageList
            messages={messages}
            conversation={conversation}
            isLoading={isLoading}
            isFetchingNextPage={isFetchingNextPage}
            hasNextPage={Boolean(hasNextPage)}
            fetchNextPage={() => {
              void fetchNextPage();
            }}
            highlightedMessageId={highlightedMessageId}
            onEditMessage={editMessage}
            onDeleteMessage={deleteMessage}
          />
          <TypingIndicator conversation={conversation} />
          <MessageComposer
            conversationId={selectedId}
            onSend={sendMessage}
          />
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/20 text-2xl">
            💬
          </div>
          <h2 className="text-xl font-semibold text-white">Your messages</h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Pick a conversation from the list or start a new direct message.
          </p>
          <button
            type="button"
            onClick={() => setNewDmOpen(true)}
            className="mt-6 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover active:scale-[0.98]"
          >
            New message
          </button>
        </div>
      )}
    </section>
  );
}
