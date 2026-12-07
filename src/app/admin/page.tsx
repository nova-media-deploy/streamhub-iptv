import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ensureDb } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { t, type Lang } from "@/lib/i18n";
import AdminDashboard from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await ensureDb();
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (session.role !== "admin") redirect("/");
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="mb-1 text-2xl font-extrabold text-white">{t(lang, "admin_title")}</h1>
      <p className="mb-5 text-xs text-slate-400">{t(lang, "admin_auto_note")}</p>
      <AdminDashboard lang={lang} />
    </div>
  );
}
