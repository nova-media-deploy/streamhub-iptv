import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getSetting, q1 } from "./db";

const COOKIE = "sh_admin";
const MAX_AGE = 7 * 24 * 60 * 60;
export const GUEST_SESSION_MAX_AGE = 365 * 24 * 60 * 60;

async function secret(): Promise<string> {
  const s = await getSetting("session_secret");
  if (!s) throw new Error("session secret missing");
  return s;
}

function sign(payload: string, key: string): string {
  return crypto.createHmac("sha256", key).update(payload).digest("base64url");
}

export async function verifyLogin(username: string, password: string): Promise<boolean> {
  const row = await q1<{ username: string; password_hash: string }>(
    `select username, password_hash from admin_users where lower(username) = lower($1) limit 1`,
    [username]
  );
  if (!row) return false;
  return bcrypt.compare(password, row.password_hash);
}

export async function createSession(
  username: string,
  role: "admin" | "guest" = "admin",
  sessionId?: string,
  maxAgeSeconds: number = MAX_AGE
): Promise<void> {
  const key = await secret();
  const sid = sessionId ?? crypto.randomBytes(12).toString("hex");
  const payload = Buffer.from(
    JSON.stringify({ u: username, r: role, sid, exp: Date.now() + maxAgeSeconds * 1000 })
  ).toString("base64url");
  const token = `${payload}.${sign(payload, key)}`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  });
}

export async function getSession(): Promise<{ u: string; role: "admin" | "guest"; sid: string } | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const key = await secret();
  const expected = sign(payload, key);
  if (
    expected.length !== sig.length ||
    !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))
  ) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return {
      u: String(data.u),
      role: data.r === "guest" ? "guest" : "admin",
      sid: String(data.sid ?? ""),
    };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const session = await getSession();
  return session !== null && session.role === "admin";
}

export async function guard(): Promise<void> {
  const session = await getSession();
  if (!session) {
    const { redirect } = await import("next/navigation");
    redirect("/admin/login");
  }
}
