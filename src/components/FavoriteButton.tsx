"use client";

import { useEffect, useState } from "react";
import { FAV_EVENT, isFavorite, toggleFavorite, type StoredItem } from "@/lib/local";
import { t, type Lang } from "@/lib/i18n";

export default function FavoriteButton({
  item,
  lang,
  variant = "icon",
}: {
  item: StoredItem;
  lang: Lang;
  variant?: "icon" | "full";
}) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const sync = () => setActive(isFavorite(item.id));
    sync();
    window.addEventListener(FAV_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(FAV_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [item.id]);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setActive(toggleFavorite(item));
  }

  if (variant === "full") {
    return (
      <button
        onClick={onClick}
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${
          active
            ? "border-rose-400/50 bg-rose-500/15 text-rose-200"
            : "border-[color:var(--color-line)] bg-white/5 text-slate-200 hover:bg-white/10"
        }`}
      >
        <Heart filled={active} />
        {active ? t(lang, "remove_favorite") : t(lang, "add_favorite")}
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      aria-label={active ? t(lang, "remove_favorite") : t(lang, "add_favorite")}
      className={`absolute end-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border backdrop-blur-md transition ${
        active
          ? "border-rose-400/60 bg-rose-500/30 text-rose-100"
          : "border-white/15 bg-black/45 text-white/80 hover:bg-black/70"
      }`}
    >
      <Heart filled={active} />
    </button>
  );
}

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}>
      <path
        d="M12 20s-7-4.35-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.65 12 20 12 20Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
