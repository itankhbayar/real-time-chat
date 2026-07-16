"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { useAuthStore } from "@/stores/auth-store";

export default function RegisterPage() {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const accessToken = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    if (hydrated && accessToken) {
      router.replace("/chat");
    }
  }, [hydrated, accessToken, router]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-8 safe-pt safe-pb sm:py-12">
      <Link
        href="/"
        className="mb-6 text-sm text-slate-400 hover:text-slate-200 sm:mb-8"
      >
        Real-Time Chat
      </Link>
      <AuthForm mode="register" />
    </main>
  );
}
