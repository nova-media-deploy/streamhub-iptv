import { q, setSetting } from "./db";
import { urlHash } from "./validate";

const BASE = "https://api.tvmaze.com";

type Show = {
  id: number;
  name: string;
  url?: string;
  premiered?: string | null;
  officialSite?: string | null;
  network?: { name?: string } | null;
  webChannel?: { name?: string } | null;
  image?: { original?: string; medium?: string } | null;
  summary?: string | null;
  type?: string | null;
};

type Episode = {
  id: number;
  name?: string;
  season?: number;
  number?: number | null;
  airdate?: string | null;
  show?: Show;
};

async function fetchJson(url: string, timeoutMs = 12000): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctl.signal, cache: "no-store", headers: { "User-Agent": "StreamHub/1.0", Accept: "application/json" } });
    if (!res.ok) throw new Error(`TVmaze responded with HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function clean(html: string | null | undefined): string | null {
  if (!html) return null;
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 700) || null;
}

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function episodeLabel(ep: Episode): string | null {
  if (!ep.season || !ep.number) return ep.name ?? null;
  const code = `S${String(ep.season).padStart(2, "0")}E${String(ep.number).padStart(2, "0")}`;
  return ep.name ? `${code} · ${ep.name}` : code;
}

/**
 * "New and upcoming": real releases pulled from TVmaze's daily airing schedule
 * (past few days through the next two weeks), with a link out to the rights holder.
 * Metadata only: these items never carry a playable stream.
 */
export async function refreshUpcoming(): Promise<{ imported: number; updated: number }> {
  const offsets: number[] = [];
  for (let d = -2; d <= 14; d++) offsets.push(d);

  const today = isoDay(0);
  const best = new Map<number, { show: Show; ep: Episode; airdate: string }>();

  // Fetch the schedule in small parallel batches so the whole pass stays quick.
  for (let i = 0; i < offsets.length; i += 4) {
    const batch = offsets.slice(i, i + 4);
    const results = await Promise.all(
      batch.map(async (offset) => {
        const date = isoDay(offset);
        try {
          const rows = (await fetchJson(`${BASE}/schedule?date=${date}`)) as Episode[];
          return Array.isArray(rows) ? rows : [];
        } catch {
          return [] as Episode[];
        }
      })
    );
    for (const rows of results) {
      for (const ep of rows) {
        const show = ep?.show;
        if (!show?.id || !show.name) continue;
        const airdate = ep.airdate ?? null;
        if (!airdate) continue;
        const link = show.officialSite || show.url || "";
        if (!link) continue;
        const prev = best.get(show.id);
        // Prefer the airing closest to today, favouring today/future over the past.
        if (!prev) {
          best.set(show.id, { show, ep, airdate });
          continue;
        }
        const score = (d: string) => (d >= today ? new Date(d).getTime() : new Date(d).getTime() - 400 * 864e5);
        if (score(airdate) < score(prev.airdate)) best.set(show.id, { show, ep, airdate });
      }
    }
  }

  const picked = [...best.values()].sort((a, b) => {
    const rank = (d: string) => (d >= today ? new Date(d).getTime() : new Date(d).getTime() + 400 * 864e5);
    return rank(a.airdate) - rank(b.airdate);
  });

  // Skip daily news, talk and panel shows: they air every day and are not releases.
  const NOT_A_RELEASE = new Set(["News", "Talk Show", "Panel Show", "Sports", "Award Show"]);
  const chosen = picked
    .filter((row) => !NOT_A_RELEASE.has(row.show.type ?? ""))
    .filter((row) => row.show.image?.original || row.show.image?.medium || row.show.summary)
    .slice(0, 60);

  let imported = 0;
  let updated = 0;
  for (const { show, ep, airdate } of chosen) {
    const link = show.officialSite || show.url || "";
    if (!link) continue;
    const existing = await q<{ id: string }>(
      `select id from items where provider = 'tvmaze' and external_id = $1 limit 1`,
      [`new:${show.id}`]
    );
    const channel = show.network?.name || show.webChannel?.name || null;
    const summary = clean(show.summary);
    const parts = [episodeLabel(ep), channel, summary].filter(Boolean) as string[];
    const description = parts.join(" — ").slice(0, 700) || null;
    await q(
      `insert into items
        (provider, external_id, title, section, kind, stream_url, page_url, poster, description,
         year, license, is_demo, url_hash, status)
       values ('tvmaze',$1,$2,'new','vod',$3,$3,$4,$5,$6,'external',false,$7,'ok')
       on conflict (provider, external_id) where external_id is not null do update set
         title = excluded.title, stream_url = excluded.stream_url, page_url = excluded.page_url,
         poster = excluded.poster, description = excluded.description, year = excluded.year,
         is_active = true, updated_at = now()`,
      [
        `new:${show.id}`,
        show.name.slice(0, 200),
        link,
        show.image?.original || show.image?.medium || null,
        description,
        (show.premiered ?? airdate).slice(0, 4),
        urlHash(link),
      ]
    );
    if (existing.length) updated += 1;
    else imported += 1;
  }

  // Retire anything that is no longer part of the current window (old runs, daily shows).
  const keep = chosen.map((row) => `new:${row.show.id}`);
  if (keep.length) {
    await q(
      `update items set is_active = false, updated_at = now()
        where provider = 'tvmaze' and section = 'new' and is_active = true
          and not (external_id = any($1::text[]))`,
      [keep]
    );
  }

  await setSetting("upcoming_refreshed_at", new Date().toISOString());
  return { imported, updated };
}
