"use client";

import { useSocketStatus } from "@/hooks/use-socket-status";

export function ConnectionStatus() {
  const status = useSocketStatus();

  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Connected
      </span>
    );
  }

  if (status === "connecting") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-amber-300">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
        Reconnecting…
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-red-300">
      <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
      Offline
    </span>
  );
}
