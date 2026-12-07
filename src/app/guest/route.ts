import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ensureDb } from "@/lib/db";
import { createSession, GUEST_SESSION_MAX_AGE } from "@/lib/auth";
import { redeemInvite } from "@/lib/invites";
import { resolveGuestLink, DEVICE_COOKIE, DEVICE_MAX_AGE } from "@/lib/guestlinks";
import { absolute } from "@/lib/url";

export const dynamic = "force-dynamic";

function clientIp(req: NextRequest): string | null {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null
  );
}

function deviceCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEVICE_MAX_AGE,
  };
}

export async function GET(req: NextRequest) {
  await ensureDb();
  const ip = clientIp(req);
  const linkToken = req.nextUrl.searchParams.get("l") ?? "";
  const code = req.nextUrl.searchParams.get("c") ?? "";

  // 1) device-bound guest link (default): works again and again, but only on the browser that opened it first
  if (linkToken) {
    const jar = await cookies();
    const device = jar.get(DEVICE_COOKIE)?.value ?? null;
    const ua = req.headers.get("user-agent")?.slice(0, 300) ?? null;
    const result = await resolveGuestLink(linkToken, device, ip, ua);
    if (result.status !== "ok") {
      const reason = result.status === "locked" ? "locked" : "invalid";
      return NextResponse.redirect(absolute(req, `/admin/login?invite=${reason}`));
    }
    await createSession(`guest-${result.linkId.slice(0, 8)}`, "guest", `gl-${result.linkId}`, GUEST_SESSION_MAX_AGE);
    const res = NextResponse.redirect(absolute(req, "/"));
    res.cookies.set(DEVICE_COOKIE, result.deviceToken, deviceCookieOptions());
    return res;
  }

  // 2) single-use invite code (optional path)
  if (code) {
    const sessionId = `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const ok = await redeemInvite(code, sessionId, ip);
    if (!ok) return NextResponse.redirect(absolute(req, "/admin/login?invite=invalid"));
    await createSession("guest", "guest", sessionId, GUEST_SESSION_MAX_AGE);
    return NextResponse.redirect(absolute(req, "/"));
  }

  return NextResponse.redirect(absolute(req, "/admin/login?invite=invalid"));
}
