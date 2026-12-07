import { NextRequest, NextResponse } from "next/server";
import { ensureDb } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { redeemInvite } from "@/lib/invites";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureDb();
  const code = req.nextUrl.searchParams.get("c") ?? "";
  const sessionId = `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null;

  const ok = await redeemInvite(code, sessionId, ip);
  if (!ok) {
    return NextResponse.redirect(new URL("/admin/login?invite=invalid", req.nextUrl.origin));
  }
  await createSession("guest", "guest", sessionId);
  return NextResponse.redirect(new URL("/", req.nextUrl.origin));
}
