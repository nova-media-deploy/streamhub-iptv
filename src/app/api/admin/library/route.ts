import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { refreshLibrary } from "@/lib/library";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(_req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const results = await refreshLibrary(true);
  return NextResponse.json({ ok: true, results });
}
