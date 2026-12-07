import { NextRequest, NextResponse } from "next/server";
import { ensureDb, setSetting } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { validateBatch } from "@/lib/validate";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { limit?: number; staleMinutes?: number };
  const summary = await validateBatch(
    Math.min(Math.max(body.limit ?? 30, 1), 120),
    Math.max(body.staleMinutes ?? 0, 0)
  );
  await setSetting("last_validation_at", new Date().toISOString());
  return NextResponse.json({ ok: true, summary });
}
