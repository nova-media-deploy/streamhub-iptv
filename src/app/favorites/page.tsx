import { cookies } from "next/headers";
import { guard } from "@/lib/auth";
import { t, type Lang } from "@/lib/i18n";
import SavedGrid from "@/components/SavedGrid";

export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  await guard();
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;
  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-extrabold text-white">{t(lang, "nav_favorites")}</h1>
      <SavedGrid lang={lang} kind="favorites" />
    </div>
  );
}
