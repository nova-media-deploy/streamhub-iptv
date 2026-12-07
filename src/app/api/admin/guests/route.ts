import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { isAdmin } from "@/lib/auth";
import { createGuestLink, listGuestLinks } from "@/lib/guestlinks";
import { absolute } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDb();
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const links = await listGuestLinks();
  return NextResponse.json({
    links: links.map((l) => ({ ...l, url: absolute({ headers: new Headers() } as unknown as NextRequest, "") === "" ? undefined : undefined })),
  });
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
      ? Math.min(body.expiresInHours, 24 * 365)
      : null;
  const link = await createGuestLink(body.label?.trim() || null, hours);
  return NextResponse.json({ ok: true, link: { ...link, url: absolute(req, link.path) } });
}
