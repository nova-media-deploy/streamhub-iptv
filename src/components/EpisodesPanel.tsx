"use client";

import { useEffect, useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { EpisodeGuide } from "@/lib/episodes";

export default function EpisodesPanel({ itemId, lang }: { itemId: string; lang: Lang }) {
  const [guide, setGuide] = useState<EpisodeGuide | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/episodes?id=${itemId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: EpisodeGuide | null) => {
        if (!alive || !data) return;
        setGuide(data);
        if (data.seasons.length) setOpen(data.seasons[0].season);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [itemId]);

  if (!guide || !guide.found) return null;

  return (
    <section className="mt-6 rounded-2xl border border-[color:var(--color-line)] bg-white/[0.03] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold text-white">{t(lang, "seasons_episodes")}</h2>
        <span className="text-xs text-slate-400">
          {guide.seasons.length} {t(lang, "seasons")}
        </span>
      </div>
      <div className="space-y-2">
        {guide.seasons.map((season) => (
          <div key={season.season} className="overflow-hidden rounded-xl border border-[color:var(--color-line)]">
            <button
              onClick={() => setOpen(open === season.season ? null : season.season)}
              className="flex w-full items-center justify-between gap-2 bg-white/[0.04] px-3 py-2 text-sm font-bold text-white"
              aria-expanded={open === season.season}
            >
              <span>
                {t(lang, "season")} {season.season}
              </span>
              <span className="text-xs text-slate-400">
                {season.episodes.length} {t(lang, "episodes")}
              </span>
            </button>
            {open === season.season && (
              <ul className="divide-y divide-white/5">
                {season.episodes.map((ep) => (
                  <li key={`${season.season}-${ep.number}`} className="flex items-center gap-3 px-3 py-2 text-xs">
                    <span className="w-8 shrink-0 text-slate-500">{ep.number ?? "-"}</span>
                    <span className="min-w-0 flex-1 truncate text-slate-200">{ep.name || t(lang, "episode")}</span>
                    <span className="shrink-0 text-slate-500">{ep.airdate || ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
      {guide.officialUrl && (
        <a
          href={guide.officialUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-3 inline-block rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500"
        >
          {t(lang, "watch_official")}
        </a>
      )}
    </section>
  );
}
