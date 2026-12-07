import { q, setSetting } from "./db";
import { urlHash } from "./validate";

const ENDPOINT = "https://graphql.anilist.co";

type Media = {
  id: number;
  siteUrl?: string;
  title?: { romaji?: string; english?: string; native?: string };
  coverImage?: { extraLarge?: string; large?: string };
  description?: string | null;
  seasonYear?: number | null;
  genres?: string[];
  averageScore?: number | null;
  episodes?: number | null;
  format?: string | null;
  externalLinks?: { site?: string; url?: string; type?: string }[] | null;
};

const QUERY = `
query ($page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
      id
      siteUrl
      title { romaji english native }
      coverImage { extraLarge large }
      description(asHtml: false)
      seasonYear
      genres
      averageScore
      episodes
      format
      externalLinks { site url type }
    }
  }
}`;

async function fetchPage(page: number, perPage: number): Promise<Media[]> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal: ctl.signal,
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "StreamHub/1.0" },
      body: JSON.stringify({ query: QUERY, variables: { page, perPage } }),
    });
    if (!res.ok) throw new Error(`AniList responded with HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { Page?: { media?: Media[] } } };
    return json?.data?.Page?.media ?? [];
  } finally {
    clearTimeout(timer);
  }
}

function clean(html: string | null | undefined): string | null {
  if (!html) return null;
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 700) || null;
}

function officialLink(media: Media): string {
  const streaming = (media.externalLinks ?? []).find(
    (l) => l?.type === "STREAMING" && l.url && /^https?:/i.test(l.url)
  );
  return streaming?.url || media.siteUrl || `https://anilist.co/anime/${media.id}`;
}

/**
 * Anime catalogue from AniList (free, no key). Metadata only: each entry links
 * out to the official streaming service that carries the title.
 */
export async function refreshAnime(): Promise<{ imported: number; updated: number }> {
  const media: Media[] = [];
  for (const page of [1, 2]) {
    try {
      const rows = await fetchPage(page, 50);
      if (!rows.length) break;
      media.push(...rows);
    } catch {
      break;
    }
  }

  const seen = new Set<number>();
  const chosen = media.filter((m) => {
    if (!m?.id || seen.has(m.id)) return false;
    seen.add(m.id);
    return Boolean(m.title?.english || m.title?.romaji || m.title?.native);
  });

  let imported = 0;
  let updated = 0;
  for (const m of chosen) {
    const title = (m.title?.english || m.title?.romaji || m.title?.native || "").slice(0, 200);
    if (!title) continue;
    const link = officialLink(m);
    const existing = await q<{ id: string }>(
      `select id from items where provider = 'anilist' and external_id = $1 limit 1`,
      [`anilist:${m.id}`]
    );
    const streaming = (m.externalLinks ?? []).find((l) => l?.type === "STREAMING")?.site;
    const bits = [
      m.format === "MOVIE" ? "فيلم" : m.format ? m.format.replace(/_/g, " ").toLowerCase() : null,
      m.format !== "MOVIE" && m.episodes ? `${m.episodes} حلقة` : null,
      m.seasonYear ? String(m.seasonYear) : null,
      m.averageScore ? `${m.averageScore}%` : null,
      streaming ? `على ${streaming}` : null,
      (m.genres ?? []).slice(0, 3).join("، ") || null,
    ].filter(Boolean) as string[];
    const description = clean(m.description);
    const full = [bits.join(" · "), description].filter(Boolean).join(" — ").slice(0, 700) || null;

    await q(
      `insert into items
        (provider, external_id, title, title_ar, section, kind, stream_url, page_url, poster, description,
         year, language, license, is_demo, url_hash, status)
       values ('anilist',$1,$2,null,'anime','vod',$3,$3,$4,$5,$6,'ja','external',false,$7,'ok')
       on conflict (provider, external_id) where external_id is not null do update set
         title = excluded.title, stream_url = excluded.stream_url, page_url = excluded.page_url,
         poster = excluded.poster, description = excluded.description, year = excluded.year,
         is_active = true, updated_at = now()`,
      [
        `anilist:${m.id}`,
        title,
        link,
        m.coverImage?.extraLarge || m.coverImage?.large || null,
        full,
        m.seasonYear ?? null,
        urlHash(link),
      ]
    );
    if (existing.length) updated += 1;
    else imported += 1;
  }

  // Retire anything no longer in the current AniList popularity window.
  const keep = chosen.map((m) => `anilist:${m.id}`);
  if (keep.length) {
    await q(
      `update items set is_active = false, updated_at = now()
        where provider = 'anilist' and section = 'anime' and is_active = true
          and not (external_id = any($1::text[]))`,
      [keep]
    );
  }

  await setSetting("anime_refreshed_at", new Date().toISOString());
  return { imported, updated };
}
