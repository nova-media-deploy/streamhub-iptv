import { Pool } from "pg";
import { DEMO_ITEMS } from "./demo";

const g = globalThis as unknown as { __sh_pool?: Pool; __sh_init?: Promise<void> };

export function getPool(): Pool {
  if (!g.__sh_pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not configured");
    g.__sh_pool = new Pool({
      connectionString,
      max: 6,
      ssl: connectionString.includes("sslmode=disable")
        ? undefined
        : { rejectUnauthorized: false },
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 15_000,
    });
  }
  return g.__sh_pool;
}

export async function q<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await getPool().query(text, params as never[]);
  return res.rows as T[];
}

export async function q1<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

const SCHEMA = `
create extension if not exists pgcrypto;

create table if not exists settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create table if not exists admin_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'm3u',
  url text not null,
  username text,
  password_enc text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_refreshed_at timestamptz,
  last_refresh_status text,
  last_refresh_message text,
  item_count integer not null default 0,
  last_validated_at timestamptz
);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references sources(id) on delete cascade,
  provider text not null default 'manual',
  external_id text,
  title text not null,
  title_ar text,
  section text not null default 'live',
  kind text not null default 'live',
  stream_url text not null,
  page_url text,
  poster text,
  description text,
  year integer,
  country text,
  language text,
  group_title text,
  license text,
  is_demo boolean not null default false,
  url_hash text not null,
  status text not null default 'unknown',
  last_checked_at timestamptz,
  last_ok_at timestamptz,
  check_error text,
  is_active boolean not null default true,
  sort_weight integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists items_provider_ext
  on items(provider, external_id) where external_id is not null;
create unique index if not exists items_source_url
  on items(source_id, url_hash) where source_id is not null;
create index if not exists items_section_idx on items(section) where is_active;
create index if not exists items_url_hash_idx on items(url_hash);
create index if not exists items_source_idx on items(source_id);

create table if not exists admin_tokens (
  id uuid primary key default gen_random_uuid(),
  label text,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table if not exists guest_invites (
  id uuid primary key default gen_random_uuid(),
  label text,
  code_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  redeemed_at timestamptz,
  redeemed_ip text,
  session_id text,
  revoked_at timestamptz
);

create table if not exists guest_links (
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
);

create table if not exists guest_link_seen (
  link_id uuid not null,
  ip text,
  ua text,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  hits integer not null default 1,
  primary key (link_id, ip, ua)
);

alter table sources add column if not exists filter_mode text not null default 'none';
alter table sources add column if not exists library_key text;
alter table items add column if not exists needs_review boolean not null default false;

create table if not exists epg_programmes (
  channel_key text not null,
  start_at timestamptz not null,
  stop_at timestamptz not null,
  title text not null,
  description text,
  primary key (channel_key, start_at)
);
create index if not exists epg_programmes_window on epg_programmes (channel_key, start_at, stop_at);

create table if not exists episode_cache (
  show_key text primary key,
  payload jsonb not null,
  fetched_at timestamptz not null default now()
);

create table if not exists import_logs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid,
  source_name text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  imported integer not null default 0,
  updated integer not null default 0,
  skipped integer not null default 0,
  duplicates integer not null default 0,
  status text not null default 'running',
  message text
);
`;

async function seedSettings() {
  const crypto = await import("node:crypto");
  for (const key of ["session_secret", "cron_secret"]) {
    const existing = await q1(`select value from settings where key = $1`, [key]);
    if (!existing) {
      await q(
        `insert into settings (key, value) values ($1, $2) on conflict (key) do nothing`,
        [key, crypto.randomBytes(32).toString("base64url")]
      );
    }
  }
}

async function seedAdmin() {
  const row = await q1<{ c: string }>(`select count(*)::text as c from admin_users`);
  if (row && Number(row.c) > 0) return;
  const username = process.env.ADMIN_USERNAME;
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!username || !hash) return;
  await q(
    `insert into admin_users (username, password_hash) values ($1, $2)
     on conflict (username) do nothing`,
    [username, hash]
  );
}

async function seedDemo() {
  const crypto = await import("node:crypto");
  for (const d of DEMO_ITEMS) {
    const urlHash = crypto.createHash("sha256").update(d.stream_url).digest("hex");
    await q(
      `insert into items
        (provider, external_id, title, title_ar, section, kind, stream_url, page_url, poster,
         description, license, is_demo, url_hash, status, sort_weight)
       values ('demo',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,$11,'unknown',$12)
       on conflict (provider, external_id) where external_id is not null do update
         set title = excluded.title, title_ar = excluded.title_ar, section = excluded.section,
             kind = excluded.kind, stream_url = excluded.stream_url, page_url = excluded.page_url,
             poster = excluded.poster, description = excluded.description,
             license = excluded.license, sort_weight = excluded.sort_weight, updated_at = now()`,
      [
        d.external_id,
        d.title,
        d.title_ar ?? null,
        d.section,
        d.kind,
        d.stream_url,
        d.page_url ?? null,
        d.poster ?? null,
        d.description ?? null,
        d.license,
        urlHash,
        d.sort_weight ?? 0,
      ]
    );
  }
}

async function init() {
  await q(SCHEMA);
  await seedSettings();
  await seedAdmin();
  await seedDemo();
}

export function ensureDb(): Promise<void> {
  if (!g.__sh_init) {
    g.__sh_init = init().catch((err) => {
      g.__sh_init = undefined;
      throw err;
    });
  }
  return g.__sh_init;
}

export async function getSetting(key: string): Promise<string | null> {
  await ensureDb();
  const row = await q1<{ value: string }>(`select value from settings where key = $1`, [key]);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await q(
    `insert into settings (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, value]
  );
}
