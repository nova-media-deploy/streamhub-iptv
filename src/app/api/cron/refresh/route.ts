import { NextRequest, NextResponse } from "next/server";
import { ensureDb, getSetting, q } from "@/lib/db";
import { BLOCKED_SQL } from "@/lib/fta";
import { runAutoRefresh, refreshNewCatalogue, refreshAnimeCatalogue, refreshWikidataRails } from "@/lib/refresh";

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
    if (req.nextUrl.searchParams.get("only") === "purge") {
      const removed = await q<{ id: string }>(
        `delete from items where title ~* $1 or coalesce(group_title,'') ~* $1 returning id`,
        [BLOCKED_SQL]
      );
      const left = await q<{ n: string }>(`select count(*)::text as n from items where is_active = true`);
      return NextResponse.json({ ok: true, mode: "purge", removed: removed.length, active: Number(left[0]?.n ?? 0) });
    }
    if (req.nextUrl.searchParams.get("only") === "wikidata") {
      const started = Date.now();
      const wd = await refreshWikidataRails();
      return NextResponse.json({ ok: true, mode: "wikidata", ...wd, ms: Date.now() - started });
    }
    if (req.nextUrl.searchParams.get("only") === "anime") {
      const started = Date.now();
      const anime = await refreshAnimeCatalogue();
      return NextResponse.json({ ok: true, mode: "anime", ...anime, ms: Date.now() - started });
    }
    if (req.nextUrl.searchParams.get("only") === "new") {
      const started = Date.now();
      const upcoming = await refreshNewCatalogue();
      return NextResponse.json({ ok: true, mode: "new", ...upcoming, ms: Date.now() - started });
    }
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
