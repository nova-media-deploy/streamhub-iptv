import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { absolute } from "@/lib/url";
import { isAdmin } from "@/lib/auth";
import { createAdminToken, listAdminTokens, revokeAllAdminTokens } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ tokens: await listAdminTokens() });
}

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { label?: string };
  const created = await createAdminToken(body.label || "login link");
  const path = `/admin/enter?t=${created.token}`;
  return NextResponse.json({ ok: true, path, url: absolute(req, path), id: created.id });
}

export async function DELETE() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const revoked = await revokeAllAdminTokens();
  return NextResponse.json({ ok: true, revoked });
}
