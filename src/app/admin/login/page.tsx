import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ensureDb } from "@/lib/db";
import { t, type Lang } from "@/lib/i18n";
import LoginForm from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  await ensureDb();
  const session = await getSession();
  if (session?.role === "admin") redirect("/admin");
  if (session?.role === "guest") redirect("/");
  const jar = await cookies();
  const lang = (jar.get("sh_lang")?.value === "en" ? "en" : "ar") as Lang;

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-10">
      <div className="glass rounded-2xl p-6">
        <h1 className="mb-1 text-xl font-extrabold text-white">{t(lang, "admin_login_title")}</h1>
        <p className="mb-5 text-xs text-slate-400">{t(lang, "admin_title")}</p>
        <LoginForm lang={lang} />
      </div>
    </div>
  );
}
