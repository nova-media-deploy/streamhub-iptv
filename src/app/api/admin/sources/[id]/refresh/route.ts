import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { refreshSource } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const outcome = await refreshSource(id);
  return NextResponse.json({ ok: outcome.ok, outcome });
}
