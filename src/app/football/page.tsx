import { cookies } from "next/headers";
import { guard } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { fetchFixtures } from "@/lib/football";
import { t, type Lang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function FootballPage() {
  await guard();
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;

  await ensureDb();
  let payload = null;
  try {
    payload = await fetchFixtures(false);
  } catch {
    payload = null;
  }

  const dayNames = [t(lang, "football_today"), t(lang, "football_tomorrow"), ""];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-2xl font-extrabold text-white md:text-3xl">{t(lang, "nav_football")}</h1>
      <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-400">{t(lang, "football_note")}</p>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-slate-500">{t(lang, "broadcaster_note")}</p>

      {!payload || payload.days.every((d) => d.fixtures.length === 0) ? (
        <div className="glass mt-6 rounded-2xl p-6 text-sm text-slate-300">
          {t(lang, "football_empty")}
        </div>
      ) : (
        payload.days.map((day, index) => (
          <section key={day.date} className="mt-6">
            <h2 className="mb-2 text-sm font-extrabold text-violet-300">
              {dayNames[index] || day.date} · {day.date}
            </h2>
            <div className="space-y-2">
              {day.fixtures.map((fx) => {
                const kickoff = fx.kickoff
                  ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Cairo",
                    }).format(new Date(fx.kickoff))
                  : "-";
                const finished = fx.homeScore !== null && fx.awayScore !== null;
                return (
                  <div
                    key={fx.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-850)] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        {fx.home} <span className="text-slate-500">vs</span> {fx.away}
                      </div>
                      <div className="text-[11px] text-slate-400">{fx.league}</div>
                      <div className="text-[11px] text-slate-300">
                        {t(lang, "broadcaster")}: {fx.tvStation || t(lang, "broadcaster_unknown")}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {finished ? (
                        <span className="rounded-lg bg-white/10 px-2 py-1 text-xs font-bold text-white">
                          {fx.homeScore} - {fx.awayScore}
                        </span>
                      ) : (
                        <span className="rounded-lg bg-violet-500/15 px-2 py-1 text-xs font-bold text-violet-200">
                          {kickoff}
                        </span>
                      )}
                      {fx.leagueWebsite && (
                        <a
                          href={fx.leagueWebsite}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="text-[11px] font-bold text-slate-300 hover:text-white"
                        >
                          {t(lang, "football_official")} ↗
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
