import { cookies } from "next/headers";
import { guard } from "@/lib/auth";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ensureDb } from "@/lib/db";
import { facets, listItems, matchCounts } from "@/lib/items";
import { isSection } from "@/lib/sections";
import { t, type Lang } from "@/lib/i18n";
import ItemCard from "@/components/ItemCard";
import Filters from "@/components/Filters";
import LiveStatus from "@/components/LiveStatus";
import { SPORTS_SUBS, subPattern, WRESTLING_PROMOS, promoPattern, WRESTLING_OFFICIAL } from "@/lib/subsections";

export const dynamic = "force-dynamic";

const TITLE_KEYS: Record<string, string> = {
  live: "nav_live",
  movies: "nav_movies",
  series: "nav_series",
  anime: "nav_anime",
  wrestling: "nav_wrestling",
  sports: "nav_sports",
  news: "nav_news",
  entertainment: "nav_entertainment",
  new: "nav_new",
};

export default async function SectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { section } = await params;
  if (!isSection(section)) notFound();

  await guard();
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;
  const sp = await searchParams;
  const page = Math.max(Number(typeof sp.page === "string" ? sp.page : "1") || 1, 1);
  const perPage = 48;
  const sortParam = typeof sp.sort === "string" ? sp.sort : "newest";
  const sub = typeof sp.sub === "string" ? sp.sub : undefined;

  await ensureDb();
  const [{ items, total }, { countries, languages }, subCounts] = await Promise.all([
    listItems({
      ...(section === "live" ? { kind: "live" as const } : { section }),
      match: section === "sports" ? subPattern(sub) : section === "wrestling" ? promoPattern(sub) : undefined,
      q: typeof sp.q === "string" ? sp.q : undefined,
      country: typeof sp.country === "string" ? sp.country : undefined,
      language: typeof sp.language === "string" ? sp.language : undefined,
      sort: sortParam === "title" || sortParam === "working" ? sortParam : "newest",
      limit: perPage,
      offset: (page - 1) * perPage,
    }),
    facets(section),
    section === "sports"
      ? matchCounts("sports", SPORTS_SUBS)
      : section === "wrestling"
      ? matchCounts("wrestling", WRESTLING_PROMOS)
      : Promise.resolve({} as Record<string, number>),
  ]);

  const pages = Math.max(Math.ceil(total / perPage), 1);

  return (
    <div className="pb-10">
      <LiveStatus lang={lang} />
      <div className="mx-auto max-w-7xl px-4 pt-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-white md:text-3xl">
            {t(lang, TITLE_KEYS[section] ?? "nav_home")}
          </h1>
          <span className="text-xs text-slate-400">
            {total} {t(lang, "items_count")}
          </span>
        </div>

        {section === "wrestling" && total === 0 && (
          <div className="mb-4 rounded-xl border border-[color:var(--color-line)] bg-white/[0.03] px-4 py-3 text-sm text-slate-300">
            {lang === "ar"
              ? "لا توجد قنوات مصارعة مجانية مضمونة حاليًا. القنوات المدفوعة لا تُدرج، وجداول الأحداث الرسمية أدناه هي الطريق الرسمي للمتابعة."
              : "No free-to-air wrestling channels right now. Paid channels are not listed; the official event schedules below are the legitimate way to follow."}
          </div>
        )}

        {section === "sports" && (
          <div className="mb-4 flex flex-wrap gap-2">
            <Link href="/sports" className={`chip ${!sub ? "active" : ""}`} aria-current={!sub ? "page" : undefined}>
              {t(lang, "all")}
            </Link>
            {SPORTS_SUBS.filter((item) => (subCounts[item.key] ?? 0) > 0).map((item) => (
              <Link
                key={item.key}
                href={`/sports?sub=${item.key}`}
                className={`chip ${sub === item.key ? "active" : ""}`}
                aria-current={sub === item.key ? "page" : undefined}
              >
                {lang === "ar" ? item.ar : item.en}
                <span className="ms-1 text-[10px] text-slate-400">{subCounts[item.key]}</span>
              </Link>
            ))}
          </div>
        )}

        {section === "wrestling" && (
          <>
            <div className="mb-4 flex flex-wrap gap-2">
              <Link href="/wrestling" className={`chip ${!sub ? "active" : ""}`} aria-current={!sub ? "page" : undefined}>
                {t(lang, "all")}
              </Link>
              {WRESTLING_PROMOS.filter((item) => (subCounts[item.key] ?? 0) > 0).map((item) => (
                <Link
                  key={item.key}
                  href={`/wrestling?sub=${item.key}`}
                  className={`chip ${sub === item.key ? "active" : ""}`}
                  aria-current={sub === item.key ? "page" : undefined}
                >
                  {lang === "ar" ? item.ar : item.en}
                  <span className="ms-1 text-[10px] text-slate-400">{subCounts[item.key]}</span>
                </Link>
              ))}
            </div>
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[color:var(--color-line)] bg-white/[0.03] px-3 py-2">
              <span className="text-xs font-bold text-slate-300">{t(lang, "wrestling_official_schedules")}</span>
              {WRESTLING_OFFICIAL.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-xs font-bold text-violet-300 hover:text-violet-200"
                >
                  {lang === "ar" ? link.ar : link.en} ↗
                </a>
              ))}
            </div>
          </>
        )}

        <Filters lang={lang} countries={countries} languages={languages} />

        {items.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <p className="text-sm font-bold text-slate-200">{t(lang, "no_results")}</p>
            <p className="mt-1 text-xs text-slate-400">{t(lang, "admin_library_hint")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} lang={lang} />
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav className="mt-6 flex flex-wrap items-center justify-center gap-2" aria-label="pagination">
            <PageLink page={page - 1} disabled={page <= 1} label={t(lang, "prev_page")} sp={sp} sortParam={sortParam} />
            {pageWindow(page, pages).map((n) => (
              <Link
                key={n}
                href={pageHref(n, sp, sortParam)}
                aria-current={n === page ? "page" : undefined}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  n === page ? "bg-violet-600 text-white" : "border border-[color:var(--color-line)] text-slate-300 hover:bg-white/5"
                }`}
              >
                {n}
              </Link>
            ))}
            <PageLink page={page + 1} disabled={page >= pages} label={t(lang, "next_page")} sp={sp} sortParam={sortParam} />
            <span className="ms-2 text-[11px] text-slate-500">
              {page} / {pages}
            </span>
          </nav>
        )}
      </div>
    </div>
  );
}

function pageHref(n: number, sp: Record<string, string | string[] | undefined>, sortParam: string): string {
  const params = new URLSearchParams();
  for (const key of ["q", "country", "language", "sub"]) {
    const value = sp[key];
    if (typeof value === "string" && value) params.set(key, value);
  }
  if (sortParam) params.set("sort", sortParam);
  params.set("page", String(n));
  return `?${params.toString()}`;
}

/** A short window of page numbers around the current page. */
function pageWindow(page: number, pages: number): number[] {
  const span = 2;
  const start = Math.max(1, Math.min(page - span, pages - span * 2));
  const end = Math.min(pages, Math.max(page + span, span * 2 + 1));
  const out: number[] = [];
  for (let n = start; n <= end; n++) out.push(n);
  return out;
}

function PageLink({
  page,
  disabled,
  label,
  sp,
  sortParam,
}: {
  page: number;
  disabled: boolean;
  label: string;
  sp: Record<string, string | string[] | undefined>;
  sortParam: string;
}) {
  if (disabled) {
    return <span className="rounded-lg border border-[color:var(--color-line)] px-3 py-1.5 text-xs font-bold text-slate-600">{label}</span>;
  }
  return (
    <Link href={pageHref(page, sp, sortParam)} className="rounded-lg border border-[color:var(--color-line)] px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-white/5">
      {label}
    </Link>
  );
}
