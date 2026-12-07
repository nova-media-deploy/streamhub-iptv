import { cookies } from "next/headers";
import { guard } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { listItems } from "@/lib/items";
import { t, type Lang } from "@/lib/i18n";
import ItemCard from "@/components/ItemCard";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await guard();
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;
  const sp = await searchParams;
  const query = typeof sp.q === "string" ? sp.q : "";

  await ensureDb();
  const { items, total } = await listItems({ q: query || undefined, limit: 60, sort: "working" });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="mb-1 text-2xl font-extrabold text-white">
        {t(lang, "search")}: <span className="text-violet-300">{query || "—"}</span>
      </h1>
      <p className="mb-5 text-xs text-slate-400">
        {total} {t(lang, "items_count")}
      </p>
      {items.length === 0 ? (
        <div className="glass rounded-2xl p-8 text-center text-sm text-slate-300">
          {t(lang, "no_results")}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} lang={lang} />
          ))}
        </div>
      )}
    </div>
  );
}
