import Link from "next/link";
import type { Item } from "@/lib/types";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import FavoriteButton from "./FavoriteButton";
import { KindBadge, LicenseBadge, StatusDot } from "./Badges";

function initials(title: string): string {
  return title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
}

export default function ItemCard({
  item,
  lang,
  compact = false,
}: {
  item: Item;
  lang: Lang;
  compact?: boolean;
}) {
  const title = lang === "ar" && item.title_ar ? item.title_ar : item.title;

  return (
    <Link
      href={`/watch/${item.id}`}
      className="card-hover group relative block overflow-hidden rounded-2xl border border-[color:var(--color-line)] bg-[color:var(--color-ink-850)]"
    >
      <FavoriteButton
        item={{ id: item.id, title, poster: item.poster, section: item.section, at: Date.now() }}
        lang={lang}
      />
      <div className={`relative w-full overflow-hidden ${compact ? "aspect-video" : "aspect-[2/3]"}`}>
        {item.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.poster}
            alt={title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-700/40 via-[#131522] to-rose-700/30">
            <span className="text-3xl font-extrabold text-white/70">{initials(title)}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-90" />
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-1 p-2">
          <KindBadge kind={item.kind} lang={lang} />
          <LicenseBadge license={item.license} isDemo={item.is_demo} lang={lang} />
        </div>
        <div className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white/95 text-black shadow-xl">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </div>
      </div>
      <div className="p-3">
        <div className="flex items-center gap-1.5">
          <StatusDot status={item.status} />
          <h3 className="line-clamp-1 text-sm font-bold text-white">{title}</h3>
        </div>
        <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
          {[item.group_title, item.year ? String(item.year) : null, item.country]
            .filter(Boolean)
            .join(" • ") || t(lang, "source")}
        </p>
        {item.source_name && (
          <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-500">
            {t(lang, "source")}: {item.source_name}
          </p>
        )}
      </div>
    </Link>
  );
}
