"use client";

import { useEffect, useRef, useState } from "react";
import { resolveMediaUrl } from "@/lib/config";
import {
  formatFileSize,
  formatMessageTime,
  type ChatMessage,
} from "@/lib/message-utils";
import { UserAvatar } from "@/components/ui/user-avatar";

type MessageItemProps = {
  message: ChatMessage;
  showHeader: boolean;
  isOwn: boolean;
  showSeen?: boolean;
  /** Brief highlight when jumped-to from search. */
  highlighted?: boolean;
  onEdit?: (messageId: string, content: string) => Promise<void>;
  onDelete?: (
    messageId: string,
    scope: "me" | "everyone",
  ) => Promise<void>;
};

/**
 * Instagram-style chat bubble with edit (text only) / delete for own messages.
 */
export function MessageItem({
  message,
  showHeader,
  isOwn,
  showSeen = false,
  highlighted = false,
  onEdit,
  onDelete,
}: MessageItemProps) {
  const failed = message.status === "failed";
  const sending = message.status === "sending";
  const deleted = Boolean(message.deletedAt);
  const isImage =
    !deleted &&
    (message.type === "IMAGE" ||
      Boolean(message.attachmentMime?.startsWith("image/")));
  const isFile =
    !deleted &&
    (message.type === "FILE" ||
      (Boolean(message.attachmentUrl) &&
        !isImage &&
        message.type !== "TEXT"));
  const mediaSrc =
    message.localPreviewUrl ||
    resolveMediaUrl(message.attachmentUrl) ||
    null;
  const hasCaption = !deleted && message.content.trim().length > 0;
  // Edit only for plain text messages — not pictures/files.
  const canEditText =
    Boolean(onEdit) &&
    !deleted &&
    !isImage &&
    !isFile &&
    message.type === "TEXT";

  const [imgBroken, setImgBroken] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  useEffect(() => {
    if (!editing) setDraft(message.content);
  }, [message.content, editing]);

  // Lock body scroll while confirm dialog is open.
  useEffect(() => {
    if (!confirmDelete) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [confirmDelete]);

  async function handleSaveEdit() {
    if (!onEdit) return;
    const next = draft.trim();
    if (!next) {
      setActionError("Message cannot be empty");
      return;
    }
    setBusy(true);
    setActionError(null);
    try {
      await onEdit(message.id, next);
      setEditing(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Edit failed");
    } finally {
      setBusy(false);
    }
  }

  async function confirmAndDelete(scope: "me" | "everyone") {
    if (!onDelete) return;
    setBusy(true);
    setActionError(null);
    try {
      await onDelete(message.id, scope);
      setConfirmDelete(false);
      setMenuOpen(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  function handleCopy() {
    if (message.content) {
      void navigator.clipboard.writeText(message.content);
    }
    setMenuOpen(false);
  }

  const canAct =
    isOwn &&
    !sending &&
    !failed &&
    !deleted &&
    Boolean(onEdit || onDelete) &&
    !message.id.startsWith("tmp-") &&
    message.status !== "sending";

  return (
    <>
      <div
        data-message-id={message.id}
        className={`flex w-full items-end gap-1.5 sm:gap-2 rounded-xl transition-colors duration-500 ${
          isOwn
            ? "justify-end pl-8 pr-1 sm:pl-16 sm:pr-2 md:pl-24"
            : "justify-start pl-1 pr-8 sm:pl-2 sm:pr-16 md:pr-24"
        } ${showHeader ? "mt-3" : "mt-1"} ${
          highlighted ? "bg-accent/20 ring-1 ring-accent/40" : ""
        }`}
      >
        {!isOwn && (
          <div className="mb-0.5 w-8 shrink-0">
            {showHeader ? (
              <UserAvatar
                name={message.sender.name}
                avatarUrl={message.sender.avatar}
                size="sm"
              />
            ) : (
              <div className="h-8 w-8" aria-hidden />
            )}
          </div>
        )}

        {canAct && !editing && isOwn && (
          <div ref={menuRef} className="relative mb-5 shrink-0 self-center">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated text-slate-300 ring-1 ring-surface-border hover:bg-white/10 hover:text-white"
              aria-label="Message actions"
              aria-expanded={menuOpen}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="currentColor"
                aria-hidden
              >
                <circle cx="12" cy="5" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="12" cy="19" r="1.5" />
              </svg>
            </button>
            {menuOpen && (
              <div className="absolute bottom-9 right-0 z-30 min-w-[8.5rem] overflow-hidden rounded-xl border border-surface-border bg-[#1a2332] py-1 shadow-2xl">
                {canEditText && (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-slate-100 hover:bg-white/10"
                    onClick={() => {
                      setDraft(message.content);
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                  >
                    <span aria-hidden>✏️</span> Edit
                  </button>
                )}
                {hasCaption && (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-slate-100 hover:bg-white/10"
                    onClick={handleCopy}
                  >
                    <span aria-hidden>📋</span> Copy
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-red-300 hover:bg-white/10"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    }}
                    disabled={busy}
                  >
                    <span aria-hidden>🗑️</span> Delete
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div
          className={`flex min-w-0 max-w-[min(100%,22rem)] flex-col sm:max-w-[min(100%,26rem)] md:max-w-[min(100%,28rem)] ${
            isOwn ? "items-end" : "items-start"
          }`}
        >
          {!isOwn && showHeader && (
            <span className="mb-1 px-1 text-xs font-medium text-slate-400">
              {message.sender.name}
            </span>
          )}

          <div
            className={`overflow-hidden rounded-2xl shadow-sm ${
              isImage && !editing && !deleted ? "p-1" : "px-3.5 py-2"
            } text-[15px] leading-relaxed ${
              deleted
                ? "border border-dashed border-slate-600 bg-surface/40 px-3.5 py-2.5 text-slate-400"
                : isOwn
                  ? "rounded-br-md bg-accent text-white"
                  : "rounded-bl-md bg-surface-elevated text-slate-100 ring-1 ring-surface-border"
            } ${sending ? "opacity-70" : ""} ${
              failed ? "ring-1 ring-red-400/60" : ""
            }`}
          >
            {deleted ? (
              <p className="flex items-center gap-2 text-sm italic">
                <span aria-hidden>🚫</span>
                <span>This message was deleted</span>
              </p>
            ) : editing ? (
              <div className="min-w-[14rem] space-y-2 sm:min-w-[16rem]">
                <p className="text-xs font-medium text-white/70">Edit message</p>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  autoFocus
                  placeholder="Message…"
                  className="input-touch w-full resize-none rounded-lg border border-white/25 bg-black/25 px-2.5 py-2 text-sm text-white outline-none ring-white/30 focus:ring-2"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditing(false);
                      setDraft(message.content);
                      setActionError(null);
                    }}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy || !draft.trim()}
                    onClick={() => void handleSaveEdit()}
                    className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-accent hover:bg-white/90 disabled:opacity-40"
                  >
                    {busy ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {isImage && mediaSrc && !imgBroken && (
                  <a
                    href={mediaSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-xl"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mediaSrc}
                      alt={message.attachmentName || "Image"}
                      className="max-h-72 w-full max-w-full object-cover"
                      loading="lazy"
                      onError={() => setImgBroken(true)}
                    />
                  </a>
                )}

                {isImage && (imgBroken || !mediaSrc) && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${
                      isOwn ? "text-white/90" : "text-slate-300"
                    }`}
                  >
                    <span aria-hidden>🖼️</span>
                    <span className="truncate">
                      {message.attachmentName || "Image"}
                    </span>
                  </div>
                )}

                {isFile && (
                  <a
                    href={mediaSrc ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={message.attachmentName ?? undefined}
                    className={`flex items-center gap-3 rounded-xl px-1 py-1 ${
                      isOwn ? "hover:bg-white/10" : "hover:bg-white/5"
                    } ${!mediaSrc ? "pointer-events-none opacity-60" : ""}`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg ${
                        isOwn ? "bg-white/15" : "bg-white/10"
                      }`}
                      aria-hidden
                    >
                      📎
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {message.attachmentName || "File"}
                      </span>
                      <span
                        className={`block text-xs ${
                          isOwn ? "text-white/70" : "text-slate-400"
                        }`}
                      >
                        {formatFileSize(message.attachmentSize) || "Download"}
                      </span>
                    </span>
                  </a>
                )}

                {hasCaption && (
                  <p
                    className={`whitespace-pre-wrap break-words ${
                      isImage || isFile ? "px-2.5 pb-1.5 pt-2" : ""
                    }`}
                  >
                    {message.content}
                  </p>
                )}

                {!hasCaption && !isImage && !isFile && (
                  <p className="whitespace-pre-wrap break-words">
                    {message.content}
                  </p>
                )}
              </>
            )}
          </div>

          {actionError && (
            <p className="mt-0.5 px-1 text-[11px] text-red-300">{actionError}</p>
          )}

          <div
            className={`mt-0.5 flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-slate-500 ${
              isOwn ? "flex-row-reverse" : "flex-row"
            }`}
          >
            <span>{formatMessageTime(message.createdAt)}</span>
            {message.editedAt && !deleted && (
              <span
                className="rounded bg-white/5 px-1 text-slate-400"
                title="Edited"
              >
                edited
              </span>
            )}
            {sending && <span>Sending…</span>}
            {failed && <span className="text-red-400">Failed</span>}
            {isOwn && !sending && !failed && !deleted && (
              <span
                className={
                  showSeen ? "font-medium text-accent" : "text-slate-500"
                }
                title={showSeen ? "Seen" : "Delivered"}
              >
                {showSeen ? "Seen" : "Sent"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Custom delete options — no browser alert */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 px-4 pb-8 sm:items-center sm:pb-0"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-message-title"
          onClick={() => {
            if (!busy) setConfirmDelete(false);
          }}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-surface-border bg-surface-elevated shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-surface-border px-5 py-4">
              <h3
                id="delete-message-title"
                className="text-base font-semibold text-white"
              >
                Delete message
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                Choose who this message is removed for.
              </p>
            </div>

            <div className="flex flex-col p-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirmAndDelete("me")}
                className="rounded-xl px-4 py-3.5 text-left hover:bg-white/5 disabled:opacity-50"
              >
                <span className="block text-sm font-semibold text-white">
                  Delete for you
                </span>
                <span className="mt-0.5 block text-xs text-slate-400">
                  Only you stop seeing this message. Others keep it.
                </span>
              </button>

              {/* Everyone: only makes sense for the sender */}
              {isOwn && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void confirmAndDelete("everyone")}
                  className="rounded-xl px-4 py-3.5 text-left hover:bg-white/5 disabled:opacity-50"
                >
                  <span className="block text-sm font-semibold text-red-300">
                    Delete for everyone
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    Remove this message for all chat members. Can&apos;t undo.
                  </span>
                </button>
              )}
            </div>

            <div className="border-t border-surface-border p-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className="min-h-11 w-full rounded-xl border border-surface-border px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-50"
              >
                {busy ? "Working…" : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
