import { q, getSetting, setSetting } from "./db";

const MAX_BYTES = 25 * 1024 * 1024;

export function channelKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\[.*?\]/g, "")
    .replace(/\b(hd|sd|fhd|uhd|1080p|720p|576p|480p|4k)\b/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ")
    .trim();
}

function decode(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseXmltvTime(value: string): Date | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, tz] = m;
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s ?? "00"}${tz ? `${tz.slice(0, 3)}:${tz.slice(3)}` : "Z"}`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type EpgStatus = {
  url: string | null;
  lastRefresh: string | null;
  programmes: number;
  channels: number;
  error: string | null;
};

export async function epgStatus(): Promise<EpgStatus> {
  const url = await getSetting("epg_url");
  const lastRefresh = await getSetting("epg_refreshed_at");
  const error = await getSetting("epg_error");
  const row = await q<{ programmes: string; channels: string }>(
    `select count(*)::text as programmes, count(distinct channel_key)::text as channels from epg_programmes`
  );
  return {
    url: url || null,
    lastRefresh: lastRefresh || null,
    programmes: Number(row[0]?.programmes ?? 0),
    channels: Number(row[0]?.channels ?? 0),
    error: error || null,
  };
}

/** Pull an XMLTV guide and keep programmes from two hours ago onwards. */
export async function refreshEpg(urlOverride?: string): Promise<{ ok: boolean; programmes: number; channels: number; message: string }> {
  const url = (urlOverride ?? (await getSetting("epg_url")) ?? "").trim();
  if (!url) return { ok: false, programmes: 0, channels: 0, message: "no EPG url configured" };
  await setSetting("epg_url", url);

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 45000);
  let text = "";
  try {
    const res = await fetch(url, { signal: ctl.signal, cache: "no-store", headers: { "User-Agent": "StreamHub/1.0" } });
    if (!res.ok) throw new Error(`EPG responded with HTTP ${res.status}`);
    const reader = res.body?.getReader();
    if (!reader) throw new Error("empty EPG response");
    const decoder = new TextDecoder();
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) break;
      text += decoder.decode(value, { stream: true });
    }
  } catch (err) {
    const message = (err as Error).message;
    await setSetting("epg_error", message);
    return { ok: false, programmes: 0, channels: 0, message };
  } finally {
    clearTimeout(timer);
  }

  const names = new Map<string, string[]>();
  for (const match of text.matchAll(/<channel\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/g)) {
    const id = match[1];
    const displayNames = [...match[2].matchAll(/<display-name[^>]*>([^<]+)<\/display-name>/g)].map((m) => decode(m[1]).trim());
    names.set(id, displayNames.filter(Boolean));
  }

  const cutoff = new Date(Date.now() - 2 * 3600 * 1000);
  type Row = { key: string; start: Date; stop: Date; title: string; description: string | null };
  const rows: Row[] = [];
  const seen = new Set<string>();

  for (const match of text.matchAll(/<programme\s+([^>]*)>([\s\S]*?)<\/programme>/g)) {
    const attrs = match[1];
    const body = match[2];
    const start = parseXmltvTime(attrs.match(/start="([^"]+)"/)?.[1] ?? "");
    const stop = parseXmltvTime(attrs.match(/stop="([^"]+)"/)?.[1] ?? "");
    const channelId = attrs.match(/channel="([^"]+)"/)?.[1] ?? "";
    if (!start || !stop || stop < cutoff) continue;
    const title = decode(body.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? "").replace(/\s+/g, " ").trim();
    if (!title) continue;
    const description = decode(body.match(/<desc[^>]*>([\s\S]*?)<\/desc>/)?.[1] ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 500) || null;

    const keys = new Set<string>();
    const idKey = channelKey(channelId);
    if (idKey) keys.add(idKey);
    for (const name of names.get(channelId) ?? []) {
      const key = channelKey(name);
      if (key) keys.add(key);
    }
    for (const key of keys) {
      const dedupe = `${key}|${start.toISOString()}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      rows.push({ key, start, stop, title, description });
    }
  }

  await q(`delete from epg_programmes where stop_at < now() - interval '6 hours'`);
  let written = 0;
  for (const row of rows) {
    try {
      await q(
        `insert into epg_programmes (channel_key, start_at, stop_at, title, description)
         values ($1,$2,$3,$4,$5)
         on conflict (channel_key, start_at) do update set
           stop_at = excluded.stop_at, title = excluded.title, description = excluded.description`,
        [row.key, row.start.toISOString(), row.stop.toISOString(), row.title, row.description]
      );
      written += 1;
    } catch {
      continue;
    }
  }

  await setSetting("epg_refreshed_at", new Date().toISOString());
  await setSetting("epg_error", "");
  const status = await epgStatus();
  return {
    ok: true,
    programmes: written,
    channels: status.channels,
    message: `${written} programmes across ${status.channels} channels`,
  };
}

export async function nowPlaying(title: string): Promise<{ title: string; stop: string } | null> {
  const key = channelKey(title);
  if (!key) return null;
  const rows = await q<{ title: string; stop_at: string }>(
    `select title, stop_at from epg_programmes
      where channel_key = $1 and start_at <= now() and stop_at > now()
      order by start_at desc limit 1`,
    [key]
  );
  const row = rows[0];
  return row ? { title: row.title, stop: row.stop_at } : null;
}
