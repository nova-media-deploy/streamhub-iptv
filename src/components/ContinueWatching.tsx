"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getProgress, type ProgressEntry } from "@/lib/local";
import { t, type Lang } from "@/lib/i18n";

function fmt(seconds: number): string {
  const total = Math.max(Math.floor(seconds), 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h > 0 ? `${h}س ${m}د` : `${m}د`;
}

export default function ContinueWatching({ lang }: { lang: Lang }) {
  const [entries, setEntries] = useState<ProgressEntry[] | null>(null);

  useEffect(() => {
    const load = () => setEntries(getProgress().slice(0, 12));
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  if (entries === null) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-white md:text-xl">{t(lang, "continue_watching")}</h2>
      </div>
      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[color:var(--color-line)] bg-white/[0.03] px-4 py-6 text-center text-sm text-slate-400">
          {t(lang, "continue_watching_empty")}
        </div>
      ) : (
        <div className="rail-scroll -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
          {entries.map((entry) => {
            const percent = Math.min((entry.position / entry.duration) * 100, 100);
            const left = Math.max(entry.duration - entry.position, 0);
            return (
              <Link
                key={entry.id}
                href={`/watch/${entry.id}`}
                className="group w-[46%] shrink-0 snap-start sm:w-[30%] md:w-[22%] lg:w-[16%]"
              >
                <div className="relative overflow-hidden rounded-xl border border-[color:var(--color-line)] bg-[#0e1018]">
                  {entry.poster ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={entry.poster}
                      alt=""
                      className="aspect-[2/3] w-full object-cover transition group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  ) : (
                    <div className="aspect-[2/3] w-full bg-gradient-to-br from-violet-900/40 to-slate-900" />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/60">
                    <div className="h-full bg-gradient-to-r from-violet-500 to-rose-500" style={{ width: `${percent}%` }} />
                  </div>
                  <div className="absolute inset-x-0 bottom-1.5 bg-gradient-to-t from-black/90 to-transparent px-2 pb-1.5 pt-6">
                    <p className="line-clamp-2 text-[11px] font-bold text-white">{entry.title}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {fmt(entry.position)} / {fmt(entry.duration)} · {t(lang, "remaining")} {fmt(left)}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
