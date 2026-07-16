"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type { UploadedFileDto } from "@chat/shared";
import { ApiClientError, api } from "@/lib/api";
import { formatFileSize } from "@/lib/message-utils";
import type { SendMessageInput } from "@/hooks/use-messages";
import { useTypingEmitter } from "@/hooks/use-typing";

type MessageComposerProps = {
  conversationId: string | null;
  disabled?: boolean;
  onSend: (input: SendMessageInput) => Promise<void>;
};

type PendingFile = {
  file: File;
  localPreviewUrl: string | null;
  isImage: boolean;
};

const MAX_BYTES = 10 * 1024 * 1024;

export function MessageComposer({
  conversationId,
  disabled,
  onSend,
}: MessageComposerProps) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState<PendingFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { onInput, stop } = useTypingEmitter(conversationId);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      if (pending?.localPreviewUrl) {
        URL.revokeObjectURL(pending.localPreviewUrl);
      }
    };
  }, [pending]);

  function clearPending() {
    setPending((prev) => {
      if (prev?.localPreviewUrl) URL.revokeObjectURL(prev.localPreviewUrl);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function onPickFile(fileList: FileList | null) {
    setError(null);
    const file = fileList?.[0];
    if (!file) return;

    if (file.size > MAX_BYTES) {
      setError("File is too large (max 10MB)");
      return;
    }

    const isImage =
      file.type.startsWith("image/") ||
      /\.(jpe?g|png|gif|webp|avif|bmp|heic|heif)$/i.test(file.name);

    setPending((prev) => {
      if (prev?.localPreviewUrl) URL.revokeObjectURL(prev.localPreviewUrl);
      return {
        file,
        isImage,
        localPreviewUrl: isImage ? URL.createObjectURL(file) : null,
      };
    });
  }

  async function submit() {
    if (!conversationId || sending || uploading || disabled) return;
    const content = value;
    const pendingFile = pending;
    if (!content.trim() && !pendingFile) return;

    setError(null);
    setSending(true);
    stop();

    let uploaded: UploadedFileDto | null = null;
    // Clone preview URL ownership for the send path; do not revoke on failure.
    const previewForSend = pendingFile?.localPreviewUrl ?? undefined;

    try {
      if (pendingFile) {
        setUploading(true);
        try {
          const result = await api.uploadFile(pendingFile.file);
          uploaded = result.file;
        } finally {
          setUploading(false);
        }
      }

      await onSend({
        content,
        file: uploaded,
        localPreviewUrl: previewForSend,
      });

      // Success only — clear composer.
      setValue("");
      setPending(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to send picture. Try again.");
      }
      // Keep pending file so the user can retry.
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const isCoarse =
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: coarse)").matches;

    if (event.key === "Enter" && !event.shiftKey && !isCoarse) {
      event.preventDefault();
      void submit();
    }
  }

  const busy = sending || uploading;
  const canSend =
    Boolean(conversationId) &&
    !busy &&
    !disabled &&
    (value.trim().length > 0 || Boolean(pending));

  return (
    <form
      onSubmit={onSubmit}
      className="shrink-0 border-t border-surface-border bg-surface pt-2 sm:pt-3 safe-pb"
    >
      <div className="mx-auto w-full max-w-3xl px-3 sm:px-6 md:px-8">
        {pending && (
          <div className="mb-2 flex items-center gap-3 rounded-xl border border-surface-border bg-surface-elevated p-2">
            {pending.isImage && pending.localPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={pending.localPreviewUrl}
                alt="Preview"
                className="h-14 w-14 rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-white/5 text-xl">
                📎
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {pending.file.name}
              </p>
              <p className="text-xs text-slate-500">
                {formatFileSize(pending.file.size)}
                {uploading ? " · Uploading…" : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={clearPending}
              disabled={busy}
              className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-40"
            >
              Remove
            </button>
          </div>
        )}

        {error && (
          <p className="mb-2 text-xs text-red-300">{error}</p>
        )}

        <div className="flex items-end gap-1.5 rounded-2xl bg-surface-elevated px-2 py-1.5 ring-1 ring-surface-border focus-within:ring-accent/60 sm:gap-2 sm:px-3 sm:py-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/*,image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.zip,.mp3,.mp4,.webm"
            onChange={(e) => onPickFile(e.target.files)}
          />
          <button
            type="button"
            disabled={!conversationId || busy || disabled}
            onClick={() => fileInputRef.current?.click()}
            className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-white/5 hover:text-white disabled:opacity-40"
            aria-label="Attach file"
            title="Attach image or file"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
            </svg>
          </button>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              onInput();
            }}
            onKeyDown={onKeyDown}
            placeholder={
              conversationId
                ? pending
                  ? "Add a caption…"
                  : "Message…"
                : "Select a conversation"
            }
            disabled={!conversationId || busy || disabled}
            rows={1}
            enterKeyHint="send"
            className="input-touch max-h-32 min-h-[44px] flex-1 resize-none bg-transparent py-2.5 text-slate-100 outline-none placeholder:text-slate-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!canSend}
            className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-white transition hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            {busy ? (
              <span className="text-[10px] font-semibold">…</span>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="currentColor"
                aria-hidden
              >
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            )}
          </button>
        </div>
        <p className="hidden px-1 pt-1 text-[10px] text-slate-600 sm:block">
          Attach images or files (max 10MB) · Enter to send · Shift+Enter for new
          line
        </p>
      </div>
    </form>
  );
}
