import { q, q1 } from "./db";

export type Episode = { number: number | null; name: string | null; airdate: string | null; runtime: number | null };
export type Season = { season: number; episodes: Episode[] };
export type EpisodeGuide = {
  found: boolean;
  showName: string | null;
  officialUrl: string | null;
  seasons: Season[];
};

const BASE = "https://api.tvmaze.com";
const TTL_HOURS = 24 * 7;

type SearchHit = {
  score: number;
  show: {
    id: number;
    name: string;
    url?: string;
    officialSite?: string | null;
    premiered?: string | null;
    network?: { name?: string } | null;
    webChannel?: { name?: string } | null;
  };
};

type RawEpisode = {
  season: number;
  number: number | null;
  name: string | null;
  airdate: string | null;
  runtime: number | null;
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

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\(\[].*?[\)\]]/g, " ")
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Episode guide for a series/movie entry: matched on TVmaze, cached for a week. */
export async function episodeGuide(itemId: string): Promise<EpisodeGuide> {
  const item = await q1<{ title: string; title_ar: string | null; page_url: string | null; section: string }>(
    `select title, title_ar, page_url, section from items where id = $1 limit 1`,
    [itemId]
  );
  if (!item) return { found: false, showName: null, officialUrl: null, seasons: [] };

  const key = normalize(item.title);
  const cached = await q1<{ payload: EpisodeGuide; fetched_at: string }>(
    `select payload, fetched_at from episode_cache where show_key = $1 limit 1`,
    [key]
  );
  if (cached && Date.now() - new Date(cached.fetched_at).getTime() < TTL_HOURS * 3600_000) {
    return cached.payload;
  }

  let guide: EpisodeGuide = { found: false, showName: null, officialUrl: item.page_url, seasons: [] };
  try {
    const hits = (await fetchJson(`${BASE}/search/shows?q=${encodeURIComponent(item.title)}`)) as SearchHit[];
    const best = Array.isArray(hits)
      ? hits
          .filter((h) => h?.show?.id && normalize(h.show.name) === key)
          .sort((a, b) => b.score - a.score)[0]
      : undefined;
    if (best) {
      const episodes = (await fetchJson(`${BASE}/shows/${best.show.id}/episodes`)) as RawEpisode[];
      const bySeason = new Map<number, Episode[]>();
      for (const ep of Array.isArray(episodes) ? episodes : []) {
        const season = Number(ep.season) || 0;
        if (season <= 0) continue;
        const list = bySeason.get(season) ?? [];
        list.push({ number: ep.number ?? null, name: ep.name ?? null, airdate: ep.airdate ?? null, runtime: ep.runtime ?? null });
        bySeason.set(season, list);
      }
      const seasons = [...bySeason.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([season, eps]) => ({
          season,
          episodes: eps.sort((a, b) => (a.number ?? 0) - (b.number ?? 0)),
        }));
      guide = {
        found: seasons.length > 0,
        showName: best.show.name,
        officialUrl: best.show.officialSite || best.show.url || item.page_url,
        seasons,
      };
    }
  } catch {
    return guide;
  }

  await q(
    `insert into episode_cache (show_key, payload, fetched_at) values ($1, $2::jsonb, now())
     on conflict (show_key) do update set payload = excluded.payload, fetched_at = now()`,
    [key, JSON.stringify(guide)]
  ).catch(() => undefined);

  return guide;
}
