"use client";

import { useEffect, useState } from "react";
import { t, type Lang } from "@/lib/i18n";

type Snapshot = {
  lastRefreshAt: string | null;
  totals: { items: number; ok: number; broken: number; unknown: number };
  sources: Array<{
    id: string;
    name: string;
    kind: string;
    items: number;
    ok: number;
    broken: number;
    lastRefreshedAt: string | null;
    lastRefreshStatus: string | null;
  }>;
};

export default function LiveStatus({ lang }: { lang: Lang }) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        const json = (await res.json()) as Snapshot;
        if (alive) setData(json);
      } catch {
        /* keep the last snapshot */
      }
    }
    load();
    const interval = setInterval(() => {
      load();
      setTick((v) => v + 1);
    }, 45_000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

  function ago(iso: string | null): string {
    if (!iso) return "-";
    const diff = Date.now() - new Date(iso).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return t(lang, "updated_just_now");
    if (minutes < 60) return `${minutes} ${t(lang, "updated_minutes")}`;
    return `${Math.floor(minutes / 60)} ${t(lang, "updated_hours")}`;
  }

  const totals = data?.totals ?? { items: 0, ok: 0, broken: 0, unknown: 0 };

  return (
    <section className="mx-auto max-w-7xl px-4 pt-4" data-tick={tick}>
      <div className="glass flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl px-4 py-3 text-xs">
        <span className="inline-flex items-center gap-2 font-bold text-emerald-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          {t(lang, "auto_update")}
        </span>
        <span className="text-slate-300">
          {t(lang, "last_update")}: <b className="text-white">{ago(data?.lastRefreshAt ?? null)}</b>
        </span>
        <span className="text-slate-300">
          {t(lang, "channels_total")}: <b className="text-white">{totals.items}</b>
        </span>
        <span className="text-emerald-300">
          {t(lang, "channels_up")}: <b>{totals.ok}</b>
        </span>
        <span className="text-rose-300">
          {t(lang, "channels_down")}: <b>{totals.broken}</b>
        </span>
        {data?.sources?.length ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400">{t(lang, "sources_health")}:</span>
            {data.sources.slice(0, 4).map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] text-slate-200"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    s.broken > 0 && s.ok === 0 ? "bg-rose-500" : "bg-emerald-400"
                  }`}
                />
                {s.name}
                <span className="text-slate-400">
                  {s.ok}/{s.items}
                </span>
              </span>
            ))}
          </span>
        ) : null}
      </div>
    </section>
  );
}
