import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { absolute } from "@/lib/url";
import { isAdmin } from "@/lib/auth";
import { createInvite, listInvites, revokeInvite } from "@/lib/invites";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ invites: await listInvites() });
}

export async function POST(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    label?: string;
    expiresInHours?: number | null;
  };
  const hours =
    typeof body.expiresInHours === "number" && body.expiresInHours > 0
      ? Math.min(body.expiresInHours, 24 * 90)
      : null;
  const created = await createInvite(body.label?.trim() || null, hours);
  return NextResponse.json({
    ok: true,
    id: created.id,
    code: created.code,
    url: absolute(req, `/guest?c=${encodeURIComponent(created.code)}`),
  });
}

export async function DELETE(req: NextRequest) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const revoked = await revokeInvite(id);
  return NextResponse.json({ ok: revoked });
}
