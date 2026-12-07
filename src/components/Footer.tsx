import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";

export default function Footer({ lang }: { lang: Lang }) {
  return (
    <footer className="mt-16 border-t border-[color:var(--color-line)] bg-[color:var(--color-ink-900)]/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="mb-1 font-bold text-slate-200">
            {t(lang, "brand")} <span className="text-violet-400">{t(lang, "brandTag")}</span>
          </div>
          <p className="max-w-xl leading-relaxed">{t(lang, "footer_note")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-300">
            {t(lang, "license_free")}
          </span>
          <span className="rounded-lg bg-sky-500/10 px-2 py-1 text-sky-300">{t(lang, "license_pd")}</span>
          <span className="rounded-lg bg-amber-500/10 px-2 py-1 text-amber-300">{t(lang, "license_cc")}</span>
          <Link href="/admin" className="hover:text-white">
            {t(lang, "nav_admin")}
          </Link>
        </div>
      </div>
    </footer>
  );
}
