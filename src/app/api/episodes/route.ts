import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { guard } from "@/lib/auth";
import { episodeGuide } from "@/lib/episodes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await guard();
  await ensureDb();
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  const guide = await episodeGuide(id);
  return NextResponse.json(guide);
}
