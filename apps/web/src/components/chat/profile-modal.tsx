"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError, api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/stores/auth-store";
import { useUiStore } from "@/stores/ui-store";
import { UserAvatar } from "@/components/ui/user-avatar";

/**
 * Edit display name + optional avatar URL.
 * Binary upload is a later phase — avatar is a remote URL for now.
 */
export function ProfileModal() {
  const open = useUiStore((s) => s.profileOpen);
  const setOpen = useUiStore((s) => s.setProfileOpen);
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open || !user) return;
    setName(user.name);
    setAvatar(user.avatar ?? "");
    setError(null);
    setSaved(false);
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open || !user) return null;

  function close() {
    setOpen(false);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const current = user;
    if (!current) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Name is required");
      return;
    }

    const trimmedAvatar = avatar.trim();
    // Empty string clears avatar; non-empty must look like a URL.
    if (
      trimmedAvatar &&
      !/^https?:\/\/.+/i.test(trimmedAvatar) &&
      !trimmedAvatar.startsWith("/")
    ) {
      setError("Avatar must be a valid http(s) URL or empty to remove");
      return;
    }

    const nextAvatar = trimmedAvatar.length > 0 ? trimmedAvatar : null;
    const nameChanged = trimmedName !== current.name;
    const avatarChanged = nextAvatar !== (current.avatar ?? null);

    if (!nameChanged && !avatarChanged) {
      close();
      return;
    }

    setSaving(true);
    try {
      const payload: { name?: string; avatar?: string | null } = {};
      if (nameChanged) payload.name = trimmedName;
      if (avatarChanged) payload.avatar = nextAvatar;

      const result = await api.updateProfile(payload);
      updateUser(result.user);
      // Conversation list embeds member names/avatars — refresh so peers see updates after reload.
      void queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      setSaved(true);
      // Brief confirmation then close.
      window.setTimeout(() => {
        setOpen(false);
      }, 450);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to update profile");
      }
    } finally {
      setSaving(false);
    }
  }

  const previewAvatar = avatar.trim() || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-start sm:px-4 sm:pt-[10vh]"
      onClick={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-surface-border bg-surface-elevated shadow-2xl sm:max-h-[80vh] sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Edit profile"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2 sm:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-slate-600" />
        </div>

        <div className="flex items-center justify-between border-b border-surface-border px-4 py-3">
          <h3 className="text-sm font-semibold text-white">Edit profile</h3>
          <button
            type="button"
            onClick={close}
            className="flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Close
          </button>
        </div>

        <form
          onSubmit={(e) => void onSubmit(e)}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 safe-pb"
        >
          <div className="mb-6 flex flex-col items-center gap-3">
            <UserAvatar
              name={name.trim() || user.name}
              avatarUrl={previewAvatar}
              size="lg"
              online
              showStatus
            />
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>

          <label className="mb-4 block">
            <span className="mb-1.5 block text-sm text-slate-300">
              Display name
            </span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              autoComplete="name"
              className="input-touch w-full rounded-xl border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
            />
          </label>

          <label className="mb-2 block">
            <span className="mb-1.5 block text-sm text-slate-300">
              Avatar URL
            </span>
            <input
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
              placeholder="https://… (optional)"
              inputMode="url"
              autoComplete="off"
              className="input-touch w-full rounded-xl border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
            />
            <span className="mt-1.5 block text-xs text-slate-500">
              Paste an image link for now. File upload comes later. Clear the
              field to remove the avatar.
            </span>
          </label>

          {error && (
            <p className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          )}
          {saved && !error && (
            <p className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
              Profile saved
            </p>
          )}

          <div className="mt-auto flex gap-2 pt-4">
            <button
              type="button"
              onClick={close}
              className="min-h-11 flex-1 rounded-xl border border-surface-border px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 flex-1 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover active:scale-[0.99] disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
