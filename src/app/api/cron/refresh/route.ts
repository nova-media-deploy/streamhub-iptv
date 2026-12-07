import { NextRequest, NextResponse } from "next/server";
import { ensureDb, getSetting } from "@/lib/db";
import { runAutoRefresh } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  await ensureDb();
  const provided = req.nextUrl.searchParams.get("key") ?? req.headers.get("x-cron-key") ?? "";
  const expected = process.env.CRON_SECRET || (await getSetting("cron_secret")) || "";
  if (!expected || provided !== expected) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await runAutoRefresh(true);
    return NextResponse.json({
      ok: true,
      finishedAt: result.finishedAt,
      sources: result.sources.length,
      imported: result.sources.reduce((sum, r) => sum + r.imported, 0),
      validation: result.validation,
      fixtures: result.fixtures,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
