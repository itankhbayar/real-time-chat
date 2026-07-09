"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";

export default function HomePage() {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (!hydrated) return;
    router.replace(accessToken ? "/chat" : "/login");
  }, [hydrated, accessToken, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center text-slate-400">
      Loading…
    </div>
  );
}
