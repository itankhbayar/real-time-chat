"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { useTypingEmitter } from "@/hooks/use-typing";

type MessageComposerProps = {
  conversationId: string | null;
  disabled?: boolean;
  onSend: (content: string) => Promise<void>;
};

export function MessageComposer({
  conversationId,
  disabled,
  onSend,
}: MessageComposerProps) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const { onInput, stop } = useTypingEmitter(conversationId);

  async function submit() {
    if (!conversationId || !value.trim() || sending || disabled) return;
    const content = value;
    setValue("");
    stop();
    setSending(true);
    try {
      await onSend(content);
    } finally {
      setSending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="border-t border-surface-border bg-surface px-4 py-3"
    >
      <div className="flex items-end gap-2 rounded-xl bg-surface-elevated px-3 py-2 ring-1 ring-surface-border focus-within:ring-accent/60">
        <textarea
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onInput();
          }}
          onKeyDown={onKeyDown}
          placeholder={
            conversationId
              ? "Message… (Enter to send, Shift+Enter for newline)"
              : "Select a conversation"
          }
          disabled={!conversationId || disabled || sending}
          rows={1}
          className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!conversationId || !value.trim() || sending || disabled}
          className="mb-1 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
        >
          Send
        </button>
      </div>
    </form>
  );
}
