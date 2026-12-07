"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { t, otherLang, type Lang } from "@/lib/i18n";

const NAV = [
  { href: "/", key: "nav_home" },
  { href: "/live", key: "nav_live" },
  { href: "/movies", key: "nav_movies" },
  { href: "/series", key: "nav_series" },
  { href: "/anime", key: "nav_anime" },
  { href: "/wrestling", key: "nav_wrestling" },
  { href: "/sports", key: "nav_sports" },
  { href: "/news", key: "nav_news" },
  { href: "/new", key: "nav_new" },
  { href: "/football", key: "nav_football" },
];

export default function Header({ lang }: { lang: Lang }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const next = otherLang(lang);

  async function switchLang() {
    await fetch("/api/lang", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: next }),
    });
    router.refresh();
    window.location.reload();
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    setOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[color:var(--color-line)] bg-[color:var(--color-ink-950)]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#8b5cf6] to-[#f43f5e] text-lg font-extrabold text-white shadow-lg shadow-violet-900/40">
            S
          </span>
          <span className="hidden text-lg font-extrabold tracking-tight sm:block">
            {t(lang, "brand")}
            <span className="ms-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">
              {t(lang, "brandTag")}
            </span>
          </span>
        </Link>

        <nav className="hidden flex-1 items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-white/10 text-white"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {t(lang, item.key)}
              </Link>
            );
          })}
        </nav>

        <form onSubmit={submitSearch} className="ms-auto hidden items-center md:flex">
          <div className="flex items-center gap-2 rounded-xl border border-[color:var(--color-line)] bg-white/5 px-3 py-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-slate-400">
              <path
                d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(lang, "search_placeholder")}
              className="w-44 bg-transparent text-sm outline-none placeholder:text-slate-500 lg:w-56"
            />
          </div>
        </form>

        <div className="flex items-center gap-1">
          <Link
            href="/favorites"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/5 hover:text-white"
            title={t(lang, "nav_favorites")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 20s-7-4.35-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.65 12 20 12 20Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
          <Link
            href="/recent"
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/5 hover:text-white"
            title={t(lang, "nav_recent")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 8v4l3 2m6-2a9 9 0 1 1-9-9 9 9 0 0 1 9 9Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </Link>
          <button
            onClick={switchLang}
            className="rounded-lg border border-[color:var(--color-line)] px-2.5 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/5"
          >
            {t(lang, "lang_switch")}
          </button>
          <button
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-white/5 lg:hidden"
            aria-label="menu"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="lg:hidden">
        <div className="rail-scroll flex gap-2 overflow-x-auto border-t border-[color:var(--color-line)] px-3 py-2">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? "border-violet-400/60 bg-violet-500/20 text-white"
                    : "border-[color:var(--color-line)] bg-white/5 text-slate-200"
                }`}
              >
                {t(lang, item.key)}
              </Link>
            );
          })}
        </div>
      </div>

      {open && (
        <div className="border-t border-[color:var(--color-line)] bg-[color:var(--color-ink-900)]/95 px-4 py-3 lg:hidden">
          <form onSubmit={submitSearch} className="mb-3 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(lang, "search_placeholder")}
              className="flex-1 rounded-xl border border-[color:var(--color-line)] bg-white/5 px-3 py-2 text-sm outline-none"
            />
            <button className="rounded-xl bg-violet-600 px-3 py-2 text-sm font-bold text-white">
              {t(lang, "search")}
            </button>
          </form>
          <div className="grid grid-cols-2 gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/5"
              >
                {t(lang, item.key)}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
