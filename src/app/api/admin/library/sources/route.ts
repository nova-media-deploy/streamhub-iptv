import { NextRequest, NextResponse } from "next/server";
import { ensureDb, q, q1 } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { SEED_SOURCES } from "@/lib/sourceseed";
import { refreshSource } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rows = await q<Record<string, unknown>>(
    `select id, name, library_key, item_count, last_refresh_status, last_refresh_message, last_refreshed_at
       from sources where library_key is not null`
  );
  const byKey = new Map(rows.map((r) => [String(r.library_key), r]));
  const seeds = SEED_SOURCES.map((seed) => {
    const row = byKey.get(seed.key);
    return {
      ...seed,
      enabled: Boolean(row),
      sourceId: row ? String(row.id) : null,
      itemCount: row ? Number(row.item_count ?? 0) : 0,
      status: row ? ((row.last_refresh_status as string) ?? null) : null,
      message: row ? ((row.last_refresh_message as string) ?? null) : null,
      refreshedAt: row ? ((row.last_refreshed_at as string) ?? null) : null,
    };
  });
  const total = seeds.reduce((n, seed) => n + seed.itemCount, 0);
  return NextResponse.json({ seeds, total });
}

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { key?: string; action?: string };
  const seed = SEED_SOURCES.find((s) => s.key === body.key);
  if (!seed) return NextResponse.json({ error: "unknown source" }, { status: 400 });

  if (body.action === "disable") {
    const removed = await q<{ id: string }>(`delete from sources where library_key = $1 returning id`, [seed.key]);
    return NextResponse.json({ ok: true, removed: removed.length });
  }

  const existing = await q1<{ id: string }>(`select id from sources where library_key = $1 limit 1`, [seed.key]);
  let sourceId = existing?.id ?? null;
  if (!sourceId) {
    const created = await q1<{ id: string }>(
      `insert into sources (name, kind, url, is_active, filter_mode, library_key)
       values ($1, 'm3u', $2, true, 'fta', $3) returning id`,
      [seed.name, seed.url, seed.key]
    );
    sourceId = created?.id ?? null;
  }
  if (!sourceId) return NextResponse.json({ error: "could not enable" }, { status: 500 });
  const outcome = await refreshSource(sourceId);
  return NextResponse.json({ ok: outcome.ok, sourceId, outcome });
}
