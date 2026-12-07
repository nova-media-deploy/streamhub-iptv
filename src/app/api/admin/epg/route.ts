import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { epgStatus, refreshEpg } from "@/lib/epg";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await epgStatus());
}

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { url?: string };
  const result = await refreshEpg(body.url?.trim() || undefined);
  return NextResponse.json({ ok: result.ok, result, status: await epgStatus() });
}
