"use client";

import { useState } from "react";
import { getConversationInitials } from "@/lib/conversation-utils";

type UserAvatarProps = {
  name: string;
  avatarUrl?: string | null;
  online?: boolean;
  size?: "sm" | "md" | "lg";
  showStatus?: boolean;
};

const sizeClass = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
} as const;

const statusSize = {
  sm: "h-2.5 w-2.5",
  md: "h-3 w-3",
  lg: "h-3.5 w-3.5",
} as const;

export function UserAvatar({
  name,
  avatarUrl,
  online = false,
  size = "md",
  showStatus = false,
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(avatarUrl) && !imgFailed;

  return (
    <div className="relative shrink-0">
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={avatarUrl ?? "none"}
          src={avatarUrl!}
          alt={name}
          onError={() => setImgFailed(true)}
          className={`${sizeClass[size]} rounded-full object-cover`}
        />
      ) : (
        <div
          className={`${sizeClass[size]} flex items-center justify-center rounded-full bg-accent/80 font-semibold text-white`}
        >
          {getConversationInitials(name)}
        </div>
      )}
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 ${statusSize[size]} rounded-full border-2 border-surface-elevated ${
            online ? "bg-emerald-400" : "bg-slate-500"
          }`}
          title={online ? "Online" : "Offline"}
        />
      )}
    </div>
  );
}
