import { t, type Lang } from "@/lib/i18n";

export function LicenseBadge({ license, isDemo, lang }: { license: string | null; isDemo: boolean; lang: Lang }) {
  const value = (license ?? "").toLowerCase();
  if (isDemo || value === "demo") {
    return (
      <span className="rounded-md bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-bold text-violet-200">
        {t(lang, "demo_label")}
      </span>
    );
  }
  if (value === "public-domain") {
    return (
      <span className="rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
        {t(lang, "license_pd")}
      </span>
    );
  }
  if (value === "external") {
    return (
      <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
        {t(lang, "external_badge")}
      </span>
    );
  }
  if (value.startsWith("cc")) {
    return (
      <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
        {t(lang, "license_cc")}
      </span>
    );
  }
  if (value === "free-to-air") {
    return (
      <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
        {t(lang, "license_free")}
      </span>
    );
  }
  return null;
}

export function StatusDot({ status }: { status: string }) {
  const color =
    status === "ok" ? "bg-emerald-400" : status === "broken" ? "bg-rose-500" : "bg-slate-500";
  return (
    <span className="inline-flex items-center gap-1">
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
    </span>
  );
}

export function KindBadge({ kind, lang }: { kind: string; lang: Lang }) {
  if (kind === "live") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
        {t(lang, "live")}
      </span>
    );
  }
  return (
    <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
      {t(lang, "vod")}
    </span>
  );
}
