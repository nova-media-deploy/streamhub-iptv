"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";

export default function Filters({
  lang,
  countries,
  languages,
}: {
  lang: Lang;
  countries: string[];
  languages: string[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.push(`?${next.toString()}`);
  }

  const selectClass =
    "rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-850)] px-3 py-2 text-sm text-slate-200 outline-none";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold text-slate-400">{t(lang, "filters")}:</span>
      {countries.length > 0 && (
        <select
          value={params.get("country") ?? ""}
          onChange={(e) => update("country", e.target.value)}
          className={selectClass}
          aria-label={t(lang, "country")}
        >
          <option value="">{`${t(lang, "country")}: ${t(lang, "all")}`}</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}
      {languages.length > 0 && (
        <select
          value={params.get("language") ?? ""}
          onChange={(e) => update("language", e.target.value)}
          className={selectClass}
          aria-label={t(lang, "language")}
        >
          <option value="">{`${t(lang, "language")}: ${t(lang, "all")}`}</option>
          {languages.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}
      <select
        value={params.get("sort") ?? "newest"}
        onChange={(e) => update("sort", e.target.value)}
        className={selectClass}
        aria-label={t(lang, "sort")}
      >
        <option value="newest">{`${t(lang, "sort")}: ${t(lang, "sort_newest")}`}</option>
        <option value="working">{t(lang, "sort_working")}</option>
        <option value="title">{t(lang, "sort_title")}</option>
      </select>
      {(params.get("country") || params.get("language") || params.get("sort")) && (
        <button
          onClick={() => router.push("?")}
          className="rounded-xl border border-[color:var(--color-line)] px-3 py-2 text-xs font-bold text-slate-300 hover:bg-white/5"
        >
          {t(lang, "clear_filters")}
        </button>
      )}
    </div>
  );
}
