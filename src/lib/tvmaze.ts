import { q, getSetting, setSetting } from "./db";

const BASE = "https://api.tvmaze.com";

type Show = {
  id: number;
  name: string;
  premiered?: string | null;
  image?: { original?: string; medium?: string } | null;
  summary?: string | null;
};

async function fetchJson(url: string, timeoutMs = 12000): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      cache: "no-store",
      headers: { "User-Agent": "StreamHub/1.0", Accept: "application/json" },
    });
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

async function lookedUp(): Promise<Set<string>> {
  const raw = await getSetting("tvmaze_checked");
  try {
    return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set<string>();
  }
}

/** Second metadata source: posters, summaries and year for series and anime. Free, no key. */
export async function enrichFromTvmaze(limit = 15): Promise<{ updated: number; checked: number }> {
  const rows = await q<{ id: string; title: string; poster: string | null; description: string | null }>(
    `select id, title, poster, description from items
      where is_active = true and section in ('series', 'anime')
        and (poster is null or description is null)
      order by updated_at desc
      limit $1`,
    [limit]
  );
  const seen = await lookedUp();
  let updated = 0;
  let checked = 0;

  for (const row of rows) {
    if (seen.has(row.id)) continue;
    checked += 1;
    try {
      const results = (await fetchJson(`${BASE}/search/shows?q=${encodeURIComponent(row.title)}`)) as Array<{ show?: Show }>;
      const show = results?.[0]?.show;
      if (show) {
        const poster = show.image?.original || show.image?.medium || row.poster;
        const description = clean(show.summary) || row.description;
        const year = show.premiered ? Number(show.premiered.slice(0, 4)) : null;
        await q(
          `update items set poster = coalesce($2, poster), description = coalesce($3, description),
             year = coalesce($4, year), updated_at = now() where id = $1`,
          [row.id, poster, description, year]
        );
        updated += 1;
      }
    } catch {
      continue;
    }
    seen.add(row.id);
  }

  await setSetting("tvmaze_checked", JSON.stringify([...seen].slice(-4000)));
  return { updated, checked };
}
