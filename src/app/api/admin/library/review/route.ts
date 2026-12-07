import { NextRequest, NextResponse } from "next/server";
import { ensureDb, q } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const rows = await q<Record<string, unknown>>(
    `select id, title, group_title, section, stream_url
       from items where needs_review = true and is_active = true
      order by title asc limit 200`
  );
  return NextResponse.json({
    items: rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      group: (r.group_title as string) ?? null,
      section: String(r.section),
    })),
  });
}

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; action?: string };
  if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
  if (body.action === "remove") {
    await q(`update items set is_active = false, needs_review = false, updated_at = now() where id = $1`, [body.id]);
    return NextResponse.json({ ok: true });
  }
  await q(`update items set needs_review = false, updated_at = now() where id = $1`, [body.id]);
  return NextResponse.json({ ok: true });
}
