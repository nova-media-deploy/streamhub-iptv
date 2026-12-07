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
};

async function fetchJson(url: string, timeoutMs = 15000): Promise<unknown> {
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

/** "New and upcoming": real releases with a link out to the rights holder. */
export async function refreshUpcoming(): Promise<{ imported: number; updated: number }> {
  const now = Date.now();
  const from = now - 120 * 864e5;
  const to = now + 120 * 864e5;
  const picked: Show[] = [];
  const seen = new Set<number>();

  for (let page = 0; page < 4; page++) {
    let shows: Show[] = [];
    try {
      shows = (await fetchJson(`${BASE}/shows?page=${page}`)) as Show[];
    } catch {
      break;
    }
    if (!Array.isArray(shows) || !shows.length) break;
    for (const show of shows) {
      if (!show?.premiered) continue;
      const t = new Date(show.premiered).getTime();
      if (Number.isNaN(t) || t < from || t > to) continue;
      if (seen.has(show.id)) continue;
      seen.add(show.id);
      picked.push(show);
    }
  }

  picked.sort((a, b) => new Date(b.premiered ?? 0).getTime() - new Date(a.premiered ?? 0).getTime());
  const chosen = picked.slice(0, 60);

  let imported = 0;
  let updated = 0;
  for (const show of chosen) {
    const link = show.officialSite || show.url || "";
    if (!link) continue;
    const existing = await q<{ id: string }>(
      `select id from items where provider = 'tvmaze' and external_id = $1 limit 1`,
      [`new:${show.id}`]
    );
    const channel = show.network?.name || show.webChannel?.name || null;
    const summary = clean(show.summary);
    const description = channel ? `${summary ?? ""} — ${channel}`.trim() : summary;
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
        show.premiered ? Number(show.premiered.slice(0, 4)) : null,
        urlHash(link),
      ]
    );
    if (existing.length) updated += 1;
    else imported += 1;
  }

  await setSetting("upcoming_refreshed_at", new Date().toISOString());
  return { imported, updated };
}
