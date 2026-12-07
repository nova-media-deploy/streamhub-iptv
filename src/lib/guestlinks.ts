import crypto from "node:crypto";
import { q, q1, getSetting } from "./db";

const TABLE = "guest_links";
export const DEVICE_COOKIE = "sh_dev";
export const DEVICE_MAX_AGE = 400 * 24 * 60 * 60;

async function pepper(): Promise<string> {
  return (await getSetting("session_secret")) ?? "streamhub";
}

async function hashValue(value: string): Promise<string> {
  return crypto.createHash("sha256").update(`${value}.${await pepper()}`).digest("hex");
}

export async function ensureGuestLinkTable(): Promise<void> {
  await q(`
    create table if not exists ${TABLE} (
      id uuid primary key default gen_random_uuid(),
      label text,
      token text not null,
      token_hash text not null unique,
      kind text not null default 'device',
      created_at timestamptz not null default now(),
      expires_at timestamptz,
      bound_device_hash text,
      bound_at timestamptz,
      last_seen_at timestamptz,
      last_ip text,
      open_count integer not null default 0,
      reset_count integer not null default 0,
      last_ua text,
      revoked_at timestamptz
    )
  `);
  await q(`
    create table if not exists guest_link_seen (
      link_id uuid not null,
      ip text,
      ua text,
      first_seen timestamptz not null default now(),
      last_seen timestamptz not null default now(),
      hits integer not null default 1,
      primary key (link_id, ip, ua)
    )
  `);
}

export type GuestLink = {
  id: string;
  label: string | null;
  kind: string;
  path: string;
  createdAt: string;
  expiresAt: string | null;
  boundAt: string | null;
  lastSeenAt: string | null;
  lastIp: string | null;
  openCount: number;
  resetCount: number;
  lastUa: string | null;
  distinctIps: number;
  distinctUas: number;
  flagged: boolean;
  revokedAt: string | null;
};

function mapLink(r: Record<string, unknown>): GuestLink {
  return {
    id: String(r.id),
    label: (r.label as string) ?? null,
    kind: String(r.kind ?? "device"),
    path: `/guest?l=${String(r.token)}`,
    createdAt: String(r.created_at),
    expiresAt: (r.expires_at as string) ?? null,
    boundAt: (r.bound_at as string) ?? null,
    lastSeenAt: (r.last_seen_at as string) ?? null,
    lastIp: (r.last_ip as string) ?? null,
    openCount: Number(r.open_count ?? 0),
    resetCount: Number(r.reset_count ?? 0),
    lastUa: (r.last_ua as string) ?? null,
    distinctIps: Number(r.distinct_ips ?? 0),
    distinctUas: Number(r.distinct_uas ?? 0),
    flagged: Number(r.distinct_ips ?? 0) > 1 || Number(r.distinct_uas ?? 0) > 1,
    revokedAt: (r.revoked_at as string) ?? null,
  };
}

export async function createGuestLink(
  label: string | null,
  expiresInHours: number | null
): Promise<GuestLink> {
  await ensureGuestLinkTable();
  const token = crypto.randomBytes(24).toString("base64url");
  const hash = await hashValue(token);
  const row = await q1<Record<string, unknown>>(
    `insert into ${TABLE} (label, token, token_hash, expires_at)
     values ($1, $2, $3, case when $4::int is null then null else now() + ($4 || ' hours')::interval end)
     returning *`,
    [label, token, hash, expiresInHours === null ? null : String(expiresInHours)]
  );
  return mapLink(row ?? {});
}

export async function listGuestLinks(): Promise<GuestLink[]> {
  await ensureGuestLinkTable();
  const rows = await q<Record<string, unknown>>(
    `select l.*,
            coalesce(s.ips, 0) as distinct_ips,
            coalesce(s.uas, 0) as distinct_uas
       from ${TABLE} l
       left join (
         select link_id, count(distinct ip) as ips, count(distinct ua) as uas
           from guest_link_seen group by link_id
       ) s on s.link_id = l.id
      order by l.created_at desc
      limit 100`
  );
  return rows.map(mapLink);
}

export async function revokeGuestLink(id: string): Promise<boolean> {
  await ensureGuestLinkTable();
  const rows = await q<{ id: string }>(
    `update ${TABLE} set revoked_at = now() where id = $1 and revoked_at is null returning id`,
    [id]
  );
  return rows.length === 1;
}

/** Forget who is bound so the next open from any browser binds afresh. */
export async function resetGuestLinkBinding(id: string): Promise<boolean> {
  await ensureGuestLinkTable();
  const rows = await q<{ id: string }>(
    `update ${TABLE}
        set bound_device_hash = null, bound_at = null, reset_count = reset_count + 1
      where id = $1 and revoked_at is null
      returning id`,
    [id]
  );
  return rows.length === 1;
}

export type ResolveResult =
  | { status: "invalid" }
  | { status: "locked"; boundAt: string | null }
  | { status: "ok"; linkId: string; label: string | null; deviceToken: string };

/**
 * Check a guest link and bind it to the browser on first use.
 * Later opens must present the same device token, so a forwarded link is refused.
 */
export async function resolveGuestLink(
  token: string,
  deviceToken: string | null,
  ip: string | null,
  userAgent: string | null = null
): Promise<ResolveResult> {
  if (!token || token.length < 16) return { status: "invalid" };
  await ensureGuestLinkTable();
  const hash = await hashValue(token);
  const row = await q1<Record<string, unknown>>(
    `select id, label, bound_device_hash, bound_at from ${TABLE}
      where token_hash = $1 and revoked_at is null
        and (expires_at is null or expires_at > now())
      limit 1`,
    [hash]
  );
  if (!row) return { status: "invalid" };

  const id = String(row.id);
  const device = deviceToken && deviceToken.length >= 20 ? deviceToken : crypto.randomBytes(32).toString("base64url");
  const deviceHash = await hashValue(`dev:${device}`);
  const bound = (row.bound_device_hash as string) ?? null;

  if (!bound) {
    const claimed = await q<{ id: string }>(
      `update ${TABLE}
          set bound_device_hash = $2, bound_at = now(), last_seen_at = now(),
              last_ip = $3, last_ua = $4, open_count = open_count + 1
        where id = $1 and bound_device_hash is null and revoked_at is null
        returning id`,
      [id, deviceHash, ip, userAgent]
    );
    if (claimed.length === 0) {
      const again = await q1<Record<string, unknown>>(
        `select bound_device_hash, bound_at from ${TABLE} where id = $1`,
        [id]
      );
      if ((again?.bound_device_hash as string) !== deviceHash) {
        return { status: "locked", boundAt: (again?.bound_at as string) ?? null };
      }
    }
  } else if (bound !== deviceHash) {
    return { status: "locked", boundAt: (row.bound_at as string) ?? null };
  } else {
    await q(
      `update ${TABLE} set last_seen_at = now(), last_ip = $2, last_ua = $3, open_count = open_count + 1 where id = $1`,
      [id, ip, userAgent]
    );
  }

  // sightings: recorded for review only, never used to refuse access
  await q(
    `insert into guest_link_seen (link_id, ip, ua) values ($1, $2, $3)
     on conflict (link_id, ip, ua)
     do update set last_seen = now(), hits = guest_link_seen.hits + 1`,
    [id, ip, userAgent]
  );

  return { status: "ok", linkId: id, label: (row.label as string) ?? null, deviceToken: device };
}
