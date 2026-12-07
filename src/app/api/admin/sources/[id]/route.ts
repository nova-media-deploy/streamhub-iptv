import { NextRequest, NextResponse } from "next/server";
import { ensureDb, q } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    url?: string;
    username?: string;
    password?: string;
    isActive?: boolean;
  };

  const sets: string[] = [];
  const values: unknown[] = [];
  if (typeof body.name === "string" && body.name.trim()) {
    values.push(body.name.trim());
    sets.push(`name = $${values.length}`);
  }
  if (typeof body.url === "string" && body.url.trim()) {
    values.push(body.url.trim());
    sets.push(`url = $${values.length}`);
  }
  if (typeof body.username === "string") {
    values.push(body.username.trim());
    sets.push(`username = $${values.length}`);
  }
  if (typeof body.password === "string" && body.password) {
    values.push(await encryptSecret(body.password));
    sets.push(`password_enc = $${values.length}`);
  }
  if (typeof body.isActive === "boolean") {
    values.push(body.isActive);
    sets.push(`is_active = $${values.length}`);
  }
  if (!sets.length) return NextResponse.json({ ok: true, unchanged: true });

  values.push(id);
  await q(`update sources set ${sets.join(", ")}, updated_at = now() where id = $${values.length}`, values);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  await q(`delete from sources where id = $1`, [id]);
  return NextResponse.json({ ok: true });
}
