import crypto from "node:crypto";
import { q, q1, getSetting } from "./db";

async function pepper(): Promise<string> {
  return (await getSetting("session_secret")) ?? "streamhub";
}

async function hashCode(code: string): Promise<string> {
  const normalized = code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return crypto.createHash("sha256").update(`${normalized}.${await pepper()}`).digest("hex");
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCode(): string {
  const bytes = crypto.randomBytes(16);
  let raw = "";
  for (let i = 0; i < 16; i++) raw += ALPHABET[bytes[i] % ALPHABET.length];
  return raw.match(/.{1,4}/g)!.join("-");
}

export type Invite = {
  id: string;
  label: string | null;
  createdAt: string;
  expiresAt: string | null;
  redeemedAt: string | null;
  sessionId: string | null;
  revokedAt: string | null;
};

export async function createInvite(
  label: string | null,
  expiresInHours: number | null
): Promise<{ id: string; code: string }> {
  const code = generateCode();
  const hash = await hashCode(code);
  const row = await q1<{ id: string }>(
    `insert into guest_invites (label, code_hash, expires_at)
     values ($1, $2, case when $3::int is null then null else now() + ($3 || ' hours')::interval end)
     returning id`,
    [label, hash, expiresInHours === null ? null : String(expiresInHours)]
  );
  return { id: row?.id ?? "", code };
}

export async function redeemInvite(
  code: string,
  sessionId: string,
  ip: string | null
): Promise<boolean> {
  if (!code || code.replace(/[^A-Za-z0-9]/g, "").length < 8) return false;
  const hash = await hashCode(code);
  const rows = await q<{ id: string }>(
    `update guest_invites
        set redeemed_at = now(), session_id = $2, redeemed_ip = $3
      where code_hash = $1
        and redeemed_at is null
        and revoked_at is null
        and (expires_at is null or expires_at > now())
      returning id`,
    [hash, sessionId, ip]
  );
  return rows.length === 1;
}

export async function listInvites(): Promise<Invite[]> {
  const rows = await q<Record<string, unknown>>(
    `select id, label, created_at, expires_at, redeemed_at, session_id, revoked_at
       from guest_invites order by created_at desc limit 100`
  );
  return rows.map((r) => ({
    id: String(r.id),
    label: (r.label as string) ?? null,
    createdAt: String(r.created_at),
    expiresAt: (r.expires_at as string) ?? null,
    redeemedAt: (r.redeemed_at as string) ?? null,
    sessionId: (r.session_id as string) ?? null,
    revokedAt: (r.revoked_at as string) ?? null,
  }));
}

export async function revokeInvite(id: string): Promise<boolean> {
  const rows = await q<{ id: string }>(
    `update guest_invites set revoked_at = now() where id = $1 and revoked_at is null and redeemed_at is null returning id`,
    [id]
  );
  return rows.length === 1;
}
