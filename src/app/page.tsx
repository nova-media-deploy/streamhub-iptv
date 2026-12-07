import Link from "next/link";
import { cookies } from "next/headers";
import { guard } from "@/lib/auth";
import { after } from "next/server";
import { ensureDb } from "@/lib/db";
import { listItems } from "@/lib/items";
import { runAutoRefresh } from "@/lib/refresh";
import { fetchFixtures } from "@/lib/football";
import { t, type Lang } from "@/lib/i18n";
import Rail from "@/components/Rail";
import LiveStatus from "@/components/LiveStatus";
import ContinueWatching from "@/components/ContinueWatching";
import ItemCard from "@/components/ItemCard";
import { KindBadge, LicenseBadge } from "@/components/Badges";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await guard();
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;

  await ensureDb();
  after(async () => {
    await runAutoRefresh(false).catch(() => undefined);
  });

  const [live, movies, series, anime, news, sports, wrestling, upcoming] = await Promise.all([
    listItems({ section: "live", limit: 14, sort: "working" }),
    listItems({ section: "movies", limit: 14 }),
    listItems({ section: "series", limit: 14 }),
    listItems({ section: "anime", limit: 14 }),
    listItems({ section: "news", limit: 14 }),
    listItems({ section: "sports", limit: 14 }),
    listItems({ section: "wrestling", limit: 14 }),
    listItems({ section: "new", limit: 14 }),
  ]);

  const hero = live.items[0] ?? movies.items[0] ?? series.items[0] ?? null;
  let fixtures: Awaited<ReturnType<typeof fetchFixtures>> | null = null;
  try {
    fixtures = await fetchFixtures(false);
  } catch {
    fixtures = null;
  }
  const todayFixtures = fixtures?.days[0]?.fixtures.slice(0, 6) ?? [];

  return (
    <div className="pb-8">
      <LiveStatus lang={lang} />

      {hero && (
        <section className="mx-auto mt-4 max-w-7xl px-4">
          <div className="relative overflow-hidden rounded-3xl border border-[color:var(--color-line)]">
            <div className="absolute inset-0 bg-gradient-to-br from-violet-800/50 via-[#0b0c14] to-rose-800/30" />
            {hero.poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={hero.poster}
                alt=""
                className="absolute inset-0 h-full w-full object-cover opacity-25"
              />
            )}
            <div className="relative flex flex-col gap-4 p-6 md:flex-row md:items-end md:justify-between md:p-10">
              <div className="max-w-xl">
                <div className="mb-3 flex items-center gap-2">
                  <span className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold text-white">
                    {t(lang, "hero_badge")}
                  </span>
                  <KindBadge kind={hero.kind} lang={lang} />
                  <LicenseBadge license={hero.license} isDemo={hero.is_demo} lang={lang} />
                </div>
                <h1 className="text-2xl font-extrabold leading-tight text-white md:text-4xl">
                  {lang === "ar" && hero.title_ar ? hero.title_ar : hero.title}
                </h1>
                {hero.description && (
                  <p className="mt-2 line-clamp-2 text-sm text-slate-300">{hero.description}</p>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link
                    href={`/watch/${hero.id}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-rose-500 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    {t(lang, "hero_watch")}
                  </Link>
                  <Link
                    href="/live"
                    className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10"
                  >
                    {t(lang, "nav_live")}
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center md:gap-3">
                {[
                  { label: t(lang, "nav_movies"), value: movies.total },
                  { label: t(lang, "nav_series"), value: series.total },
                  { label: t(lang, "nav_live"), value: live.total },
                ].map((stat) => (
                  <div key={stat.label} className="glass rounded-xl px-3 py-2">
                    <div className="text-lg font-extrabold text-white">{stat.value}</div>
                    <div className="text-[10px] text-slate-300">{stat.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <ContinueWatching lang={lang} />

      <Rail title={t(lang, "home_live_now")} href="/live" items={live.items} lang={lang} />
      <Rail title={t(lang, "home_movies")} href="/movies" items={movies.items} lang={lang} />
      <Rail title={t(lang, "home_series")} href="/series" items={series.items} lang={lang} />
      <Rail title={t(lang, "nav_anime")} href="/anime" items={anime.items} lang={lang} />
      <Rail title={t(lang, "home_news")} href="/news" items={news.items} lang={lang} />
      <Rail title={t(lang, "home_sports")} href="/sports" items={sports.items} lang={lang} />
      <Rail title={t(lang, "nav_wrestling")} href="/wrestling" items={wrestling.items} lang={lang} />
      <Rail title={t(lang, "nav_new")} href="/new" items={upcoming.items} lang={lang} />

      {true && (
        <section className="mx-auto max-w-7xl px-4 py-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-white md:text-xl">{t(lang, "home_football")}</h2>
            <Link href="/football" className="text-xs font-bold text-violet-300 hover:text-violet-200">
              {t(lang, "view_all")} →
            </Link>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {todayFixtures.length === 0 && (
              <div className="rounded-2xl border border-dashed border-[color:var(--color-line)] bg-white/[0.03] px-4 py-6 text-center text-sm text-slate-400 md:col-span-2">
                {t(lang, "section_empty")}
              </div>
            )}
            {todayFixtures.map((fx) => (
              <div
                key={fx.id}
                className="flex items-center justify-between rounded-xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-850)] px-3 py-2 text-sm"
              >
                <span className="font-bold text-white">
                  {fx.home} <span className="text-slate-500">vs</span> {fx.away}
                </span>
                <span className="text-xs text-slate-400">
                  {fx.kickoff
                    ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Africa/Cairo",
                      }).format(new Date(fx.kickoff))
                    : "-"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {hero === null && (
        <div className="mx-auto mt-10 max-w-3xl px-4 text-center text-slate-400">
          <p className="text-sm">{t(lang, "admin_channels_empty")}</p>
        </div>
      )}
    </div>
  );
}
