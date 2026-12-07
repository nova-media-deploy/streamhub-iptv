import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { resetGuestLinkBinding, revokeGuestLink } from "@/lib/guestlinks";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action === "revoke") {
    return NextResponse.json({ ok: await revokeGuestLink(id) });
  }
  if (body.action === "reset") {
    return NextResponse.json({ ok: await resetGuestLinkBinding(id) });
  }
  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
