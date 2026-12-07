import { NextRequest, NextResponse } from "next/server";
import { ensureDb, q } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { testXtream } from "@/lib/xtream";
import { refreshSource } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sources = await q(
    `select s.id, s.name, s.kind, s.url, s.username, s.is_active, s.created_at,
            s.last_refreshed_at, s.last_refresh_status, s.last_refresh_message,
            s.item_count, s.last_validated_at,
            (select count(*) from items i where i.source_id = s.id and i.is_active and i.status = 'ok')::int as ok_count,
            (select count(*) from items i where i.source_id = s.id and i.is_active and i.status = 'broken')::int as broken_count
       from sources s order by s.created_at asc`
  );
  return NextResponse.json({ sources });
}

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    kind?: string;
    url?: string;
    username?: string;
    password?: string;
    refreshNow?: boolean;
  };

  const name = (body.name ?? "").trim();
  const url = (body.url ?? "").trim();
  const kind = body.kind === "xtream" ? "xtream" : "m3u";
  if (!name || !url) return NextResponse.json({ error: "name and url are required" }, { status: 400 });
  if (!/^https?:\/\//i.test(url)) {
    return NextResponse.json({ error: "url must start with http:// or https://" }, { status: 400 });
  }

  let passwordEnc: string | null = null;
  if (kind === "xtream") {
    if (!body.username || !body.password) {
      return NextResponse.json({ error: "Xtream needs username and password" }, { status: 400 });
    }
    const test = await testXtream({ base: url, username: body.username, password: body.password });
    if (!test.ok) {
      return NextResponse.json({ error: `Xtream check failed: ${test.message}` }, { status: 400 });
    }
    passwordEnc = await encryptSecret(body.password);
  }

  const rows = await q<{ id: string }>(
    `insert into sources (name, kind, url, username, password_enc)
     values ($1,$2,$3,$4,$5) returning id`,
    [name, kind, url, kind === "xtream" ? body.username : null, passwordEnc]
  );

  const id = rows[0].id;
  let outcome = null;
  if (body.refreshNow !== false) {
    outcome = await refreshSource(id);
  }
  return NextResponse.json({ ok: true, id, outcome });
}
