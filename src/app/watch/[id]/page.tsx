import Link from "next/link";
import { cookies } from "next/headers";
import { guard } from "@/lib/auth";
import { notFound } from "next/navigation";
import { ensureDb } from "@/lib/db";
import { getItem, relatedItems } from "@/lib/items";
import { t, type Lang } from "@/lib/i18n";
import Player from "@/components/Player";
import EpisodesPanel from "@/components/EpisodesPanel";
import Rail from "@/components/Rail";
import FavoriteButton from "@/components/FavoriteButton";
import RecentTracker from "@/components/RecentTracker";
import { KindBadge, LicenseBadge, StatusDot } from "@/components/Badges";
import { nowPlaying } from "@/lib/epg";

export const dynamic = "force-dynamic";

export default async function WatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await guard();
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;

  await ensureDb();
  const item = await getItem(id);
  if (!item) notFound();

  const related = await relatedItems(item, 12);
  const onAir = item.kind === "live" ? await nowPlaying(item.title).catch(() => null) : null;
  const title = lang === "ar" && item.title_ar ? item.title_ar : item.title;

  return (
    <div className="pb-10">
      <RecentTracker id={item.id} title={title} poster={item.poster} section={item.section} />
      <div className="mx-auto max-w-6xl px-4 pt-5">
        <Link href={`/${item.section}`} className="mb-3 inline-block text-xs font-bold text-violet-300">
          ← {t(lang, "back")}
        </Link>

        {item.license === "external" ? (
          <div className="overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6">
            {item.poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.poster} alt="" className="mb-4 max-h-72 w-auto rounded-xl object-cover" />
            )}
            <p className="mb-3 text-sm font-bold text-emerald-100">{t(lang, "external_note")}</p>
            <a
              href={item.page_url ?? item.stream_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold text-white"
            >
              {t(lang, "external_cta")}
            </a>
          </div>
        ) : (
          <Player
            src={item.stream_url}
            poster={item.poster}
            lang={lang}
            isLive={item.kind === "live"}
            title={title}
            item={{ id: item.id, title, poster: item.poster, section: item.section }}
          />
        )}

        {item.kind === "vod" && <EpisodesPanel itemId={item.id} lang={lang} />}

        <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            {onAir && (
              <p className="mb-2 inline-flex flex-wrap items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs font-bold text-violet-200">
                <span>{t(lang, "now_showing")}</span>
                <span className="text-white">{onAir.title}</span>
                <span className="text-slate-300">
                  {new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Africa/Cairo",
                  }).format(new Date(onAir.stop))}
                </span>
              </p>
            )}
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <KindBadge kind={item.kind} lang={lang} />
              <LicenseBadge license={item.license} isDemo={item.is_demo} lang={lang} />
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <StatusDot status={item.status} />
                {item.status === "ok"
                  ? t(lang, "status_ok")
                  : item.status === "broken"
                    ? t(lang, "status_broken")
                    : t(lang, "status_unknown")}
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-white md:text-3xl">{title}</h1>
            <p className="mt-1 text-xs text-slate-400">
              {[item.group_title, item.year ? String(item.year) : null, item.country, item.language]
                .filter(Boolean)
                .join(" • ")}
            </p>
            {item.description && (
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">{item.description}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            <FavoriteButton
              item={{ id: item.id, title, poster: item.poster, section: item.section, at: Date.now() }}
              lang={lang}
              variant="full"
            />
            {item.page_url && (
              <a
                href={item.page_url}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-xl border border-[color:var(--color-line)] px-4 py-2.5 text-center text-xs font-bold text-slate-200 hover:bg-white/5"
              >
                {t(lang, "open_source")} ↗
              </a>
            )}
          </div>
        </div>
      </div>

      <Rail title={t(lang, "related")} href={`/${item.section}`} items={related} lang={lang} />
    </div>
  );
}
