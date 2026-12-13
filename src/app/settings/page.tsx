"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { AppShell } from "@/components/app-shell";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export default function SettingsPage() {
  const { data: session, status: authStatus, update } = useSession();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("USER");
  const [googleConnected, setGoogleConnected] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.replace("/login");
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus === "authenticated") {
      fetch("/api/account")
        .then((r) => r.json())
        .then((d) => {
          if (d.user) {
            setName(d.user.name ?? "");
            setEmail(d.user.email ?? "");
            setRole(d.user.role ?? "USER");
            setGoogleConnected(
              d.user.connectedProviders?.includes("google") ?? false
            );
          }
        })
        .catch(() => {});
    }
  }, [authStatus]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed");
      await update({ name });
      setMessage("Profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Account Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Manage your profile details and session information.
        </p>

        <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-base font-semibold text-zinc-900">Sign-in methods</h2>
          <p className="mt-1 text-sm text-zinc-600">
            Connect Google to use it with this account.
          </p>
          <button
            type="button"
            disabled={googleConnected}
            onClick={() => signIn("google", { callbackUrl: "/settings" })}
            className="mt-4 rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:cursor-default disabled:text-emerald-700"
          >
            {googleConnected ? "Google connected" : "Connect Google"}
          </button>
        </section>

        <form
          onSubmit={handleSave}
          className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 space-y-4"
        >
          {message && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>{message}</span>
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              disabled
              value={email || session?.user?.email || ""}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-500"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-zinc-500">Role: {role}</span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
