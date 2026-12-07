import { NextRequest, NextResponse } from "next/server";
import { ensureDb, q } from "@/lib/db";
import { isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    isActive?: boolean;
    title?: string;
    section?: string;
  };
  const sets: string[] = [];
  const values: unknown[] = [];
  if (typeof body.isActive === "boolean") {
    values.push(body.isActive);
    sets.push(`is_active = $${values.length}`);
  }
  if (typeof body.title === "string" && body.title.trim()) {
    values.push(body.title.trim());
    sets.push(`title = $${values.length}`);
  }
  if (typeof body.section === "string") {
    values.push(body.section);
    sets.push(`section = $${values.length}`);
  }
  if (!sets.length) return NextResponse.json({ ok: true, unchanged: true });
  values.push(id);
  await q(`update items set ${sets.join(", ")}, updated_at = now() where id = $${values.length}`, values);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  await q(`update items set is_active = false, updated_at = now() where id = $1`, [id]);
  return NextResponse.json({ ok: true });
}
