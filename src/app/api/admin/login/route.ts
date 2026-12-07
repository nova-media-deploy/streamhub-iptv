import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { createSession, verifyLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  await ensureDb();
  const body = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  const username = (body.username ?? "").trim();
  const password = body.password ?? "";
  if (!username || !password) {
    return NextResponse.json({ ok: false, error: "missing" }, { status: 400 });
  }
  const ok = await verifyLogin(username, password);
  if (!ok) return NextResponse.json({ ok: false, error: "invalid" }, { status: 401 });
  await createSession(username);
  return NextResponse.json({ ok: true });
}
