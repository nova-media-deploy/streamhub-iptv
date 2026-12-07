import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PATHS = [
  /^\/admin\/login\/?$/,
  /^\/admin\/enter\/?$/,
  /^\/guest\/?$/,
  /^\/api\/admin\/login\/?$/,
  /^\/api\/cron\//,
  /^\/_next\//,
  /^\/favicon\.ico$/,
  /^\/robots\.txt$/,
];

function harden(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PATHS.some((re) => re.test(pathname))) {
    return harden(NextResponse.next());
  }

  const hasSession = Boolean(req.cookies.get("sh_admin")?.value);
  if (hasSession) return harden(NextResponse.next());

  if (pathname.startsWith("/api/")) {
    return harden(NextResponse.json({ error: "unauthorized" }, { status: 401 }));
  }

  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  url.search = "";
  return harden(NextResponse.redirect(url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
