import Link from "next/link";
import type { Item } from "@/lib/types";
import type { Lang } from "@/lib/i18n";
import { t } from "@/lib/i18n";
import ItemCard from "./ItemCard";

export default function Rail({
  title,
  href,
  items,
  lang,
}: {
  title: string;
  href?: string;
  items: Item[];
  lang: Lang;
}) {
  if (!items.length) return null;
  return (
    <section className="mx-auto max-w-7xl px-4 py-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-white md:text-xl">{title}</h2>
        {href && (
          <Link href={href} className="text-xs font-bold text-violet-300 hover:text-violet-200">
            {t(lang, "view_all")} →
          </Link>
        )}
      </div>
      <div className="rail-scroll -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {items.map((item) => (
          <div key={item.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] md:w-[22%] lg:w-[16%]">
            <ItemCard item={item} lang={lang} />
          </div>
        ))}
      </div>
    </section>
  );
}
