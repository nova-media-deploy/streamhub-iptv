"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getFavorites, getRecent, FAV_EVENT, type StoredItem } from "@/lib/local";
import { t, type Lang } from "@/lib/i18n";
import type { Item } from "@/lib/types";
import ItemCard from "./ItemCard";

export default function SavedGrid({ lang, kind }: { lang: Lang; kind: "favorites" | "recent" }) {
  const [items, setItems] = useState<Item[]>([]);
  const [stored, setStored] = useState<StoredItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      const list = kind === "favorites" ? getFavorites() : getRecent();
      setStored(list);
      if (!list.length) {
        setItems([]);
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/items?ids=${list.map((i) => i.id).join(",")}&limit=100`, {
          cache: "no-store",
        });
        const json = (await res.json()) as { items: Item[] };
        if (!alive) return;
        const order = new Map(list.map((i, index) => [i.id, index]));
        const sorted = (json.items ?? []).sort(
          (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
        );
        setItems(sorted);
      } catch {
        setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    const sync = () => load();
    window.addEventListener(FAV_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      alive = false;
      window.removeEventListener(FAV_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [kind]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton aspect-[2/3] rounded-2xl" />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-sm text-slate-300">
          {kind === "favorites" ? t(lang, "favorites_empty") : t(lang, "recent_empty")}
        </p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white"
        >
          {t(lang, "nav_home")}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} lang={lang} />
      ))}
    </div>
  );
}
