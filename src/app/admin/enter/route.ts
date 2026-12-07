import { NextRequest, NextResponse } from "next/server";
import { ensureDb, q1 } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { verifyAdminToken } from "@/lib/tokens";
import { absolute } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureDb();
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const ok = await verifyAdminToken(token);
  if (!ok) {
    return NextResponse.redirect(absolute(req, "/admin/login?bad=1"));
  }
  const admin = await q1<{ username: string }>(`select username from admin_users order by created_at asc limit 1`);
  await createSession(admin?.username ?? "admin");
  return NextResponse.redirect(absolute(req, "/admin"));
}
