import type { NextRequest } from "next/server";

/** Public base URL of the deployment, honouring the proxy headers Render sets. */
export function baseUrl(req: NextRequest): string {
  const env = process.env.APP_BASE_URL?.trim();
  if (env) return env.replace(/\/+$/, "");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    "localhost:3000";
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export function absolute(req: NextRequest, path: string): string {
  return `${baseUrl(req)}${path.startsWith("/") ? path : `/${path}`}`;
}
