"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";

export default function LoginForm({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        setError(t(lang, "admin_wrong"));
        setBusy(false);
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError(t(lang, "error_generic"));
      setBusy(false);
    }
  }

  const input =
    "w-full rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-900)] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500";

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-bold text-slate-300">{t(lang, "admin_username")}</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          className={input}
          required
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-bold text-slate-300">{t(lang, "admin_password")}</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          className={input}
          required
        />
      </div>
      {error && <p className="text-xs font-bold text-rose-300">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
      >
        {busy ? t(lang, "admin_working") : t(lang, "admin_login")}
      </button>
    </form>
  );
}
