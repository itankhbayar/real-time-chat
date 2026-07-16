"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiClientError, api, persistAuthResult } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

type Mode = "login" | "register";

type AuthFormProps = {
  mode: Mode;
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result =
        mode === "register"
          ? await api.register({ name, email, password })
          : await api.login({ email, password });

      persistAuthResult(result);
      setSession({
        accessToken: result.tokens.accessToken,
        user: result.user,
      });
      router.replace("/chat");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-surface-border bg-surface-elevated p-5 shadow-xl sm:p-8">
      <h1 className="text-xl font-semibold text-white sm:text-2xl">
        {mode === "register" ? "Create account" : "Sign in"}
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        Real-time messaging with friends.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 sm:mt-8">
        {mode === "register" && (
          <label className="block">
            <span className="mb-1.5 block text-sm text-slate-300">Name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-touch w-full rounded-lg border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
              autoComplete="name"
            />
          </label>
        )}

        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-300">Email</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-touch w-full rounded-lg border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
            autoComplete="email"
            inputMode="email"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm text-slate-300">Password</span>
          <input
            required
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-touch w-full rounded-lg border border-surface-border bg-surface px-3 py-3 outline-none ring-accent focus:ring-2"
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
          />
        </label>

        {error && (
          <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-accent py-3 text-sm font-semibold text-white transition hover:bg-accent-hover active:scale-[0.99] disabled:opacity-60"
        >
          {loading
            ? "Please wait…"
            : mode === "register"
              ? "Create account"
              : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        {mode === "register" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-accent hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            Need an account?{" "}
            <Link href="/register" className="text-accent hover:underline">
              Register
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
