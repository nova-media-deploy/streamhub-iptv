import crypto from "node:crypto";
import { q, q1, getSetting } from "./db";

const TABLE = "admin_tokens";

export async function ensureTokenTable(): Promise<void> {
  await q(`
    create table if not exists ${TABLE} (
      id uuid primary key default gen_random_uuid(),
      label text,
      token_hash text not null unique,
      created_at timestamptz not null default now(),
      last_used_at timestamptz,
      revoked_at timestamptz
    )
  `);
}

async function hashToken(token: string): Promise<string> {
  const pepper = (await getSetting("session_secret")) ?? "streamhub";
  return crypto.createHash("sha256").update(`${token}.${pepper}`).digest("hex");
}

export type CreatedToken = { id: string; token: string };

export async function createAdminToken(label = "login link"): Promise<CreatedToken> {
  await ensureTokenTable();
  const token = crypto.randomBytes(32).toString("base64url");
  const hash = await hashToken(token);
  const row = await q1<{ id: string }>(
    `insert into ${TABLE} (label, token_hash) values ($1, $2) returning id`,
    [label, hash]
  );
  return { id: row?.id ?? "", token };
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  if (!token || token.length < 20) return false;
  await ensureTokenTable();
  const hash = await hashToken(token);
  const row = await q1<{ id: string }>(
    `select id from ${TABLE} where token_hash = $1 and revoked_at is null limit 1`,
    [hash]
  );
  if (!row) return false;
  await q(`update ${TABLE} set last_used_at = now() where id = $1`, [row.id]);
  return true;
}

export async function listAdminTokens(): Promise<
  Array<{ id: string; label: string | null; createdAt: string; lastUsedAt: string | null; revokedAt: string | null }>
> {
  await ensureTokenTable();
  const rows = await q<Record<string, unknown>>(
    `select id, label, created_at, last_used_at, revoked_at from ${TABLE} order by created_at desc limit 20`
  );
  return rows.map((r) => ({
    id: String(r.id),
    label: (r.label as string) ?? null,
    createdAt: String(r.created_at),
    lastUsedAt: (r.last_used_at as string) ?? null,
    revokedAt: (r.revoked_at as string) ?? null,
  }));
}

export async function revokeAllAdminTokens(): Promise<number> {
  await ensureTokenTable();
  const rows = await q<{ id: string }>(
    `update ${TABLE} set revoked_at = now() where revoked_at is null returning id`
  );
  return rows.length;
}
