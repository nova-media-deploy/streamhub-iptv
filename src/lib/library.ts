import { q, getSetting, setSetting } from "./db";
import { urlHash } from "./validate";
import type { Section } from "./types";

const ARCHIVE = "https://archive.org";

export const LIBRARY_QUERIES: Record<string, string> = {
  movies: "collection:feature_films AND mediatype:movies",
  series: "collection:classic_tv AND mediatype:movies",
  anime: "collection:animationandcartoons AND mediatype:movies",
  wrestling: "mediatype:movies AND subject:wrestling",
};

export const LIBRARY_SECTIONS: Section[] = ["movies", "series", "anime", "wrestling"];

/**
 * Titles that never belong in the catalogue: exploitation, adult material and
 * propaganda. Archive.org downloads-sorting surfaces these first, so they are
 * dropped by name and description before anything is imported.
 */
const CURATED_BLOCK: RegExp[] = [
  /nudis/i, /naturis/i, /exploitation/i, /sexploitation/i, /erotic/i, /adult/i,
  /xxx/i, /porn/i, /molester/i, /pa?edophil/i, /rape/i, /snuff/i,
  /birth of a nation/i, /triumph of the will/i, /nazi propagand/i, /white power/i,
  /striptease/i, /burlesque/i, /go-?go dancer/i, /stag film/i,
];

export function isCuratedOut(title: string, description: string | null): boolean {
  const haystack = `${title} ${description ?? ""}`;
  return CURATED_BLOCK.some((re) => re.test(haystack));
}

type SearchDoc = {
  identifier: string;
  title?: string;
  year?: string | number;
  description?: string | string[];
  licenseurl?: string;
  downloads?: number;
};

type MetaFile = { name: string; format?: string; size?: string; source?: string };

function pickFile(files: MetaFile[]): MetaFile | null {
  const playable = files.filter((f) => /\.(mp4|m4v|webm|ogv)$/i.test(f.name));
  if (!playable.length) return null;
  const byName = (needle: string) =>
    playable.find((f) => f.name.toLowerCase().includes(needle));
  return (
    byName("512kb") ||
    playable.find((f) => (f.format || "").toLowerCase() === "h.264") ||
    playable.find((f) => f.name.toLowerCase().endsWith(".mp4")) ||
    playable[0]
  );
}

async function fetchJson(url: string, timeoutMs = 15000): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      cache: "no-store",
      headers: { "User-Agent": "StreamHub/1.0 (+catalogue import)", Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Archive responded with HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function firstText(value: string | string[] | undefined): string | null {
  if (!value) return null;
  const text = Array.isArray(value) ? value[0] : value;
  if (!text) return null;
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 900) || null;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        out[index] = await fn(items[index]);
      }
    })
  );
  return out;
}

export type LibraryResult = { section: string; imported: number; updated: number; skipped: number };

export async function refreshLibrarySection(
  section: Section,
  rows = 24
): Promise<LibraryResult> {
  const query = LIBRARY_QUERIES[section];
  if (!query) return { section, imported: 0, updated: 0, skipped: 0 };

  const params = new URLSearchParams();
  params.set("q", query);
  for (const field of ["identifier", "title", "year", "description", "licenseurl", "downloads"]) {
    params.append("fl[]", field);
  }
  params.append("sort[]", "downloads desc");
  params.set("rows", String(rows));
  params.set("page", "1");
  params.set("output", "json");

  const data = (await fetchJson(`${ARCHIVE}/advancedsearch.php?${params.toString()}`)) as {
    response?: { docs?: SearchDoc[] };
  };
  const docs = data?.response?.docs ?? [];
  if (!docs.length) return { section, imported: 0, updated: 0, skipped: 0 };

  const resolved = await mapLimit(docs, 5, async (doc) => {
    try {
      const meta = (await fetchJson(`${ARCHIVE}/metadata/${encodeURIComponent(doc.identifier)}`)) as {
        files?: MetaFile[];
        metadata?: { licenseurl?: string; title?: string; year?: string };
      };
      const file = pickFile(meta.files ?? []);
      if (!file) return null;
      const streamUrl = `${ARCHIVE}/download/${encodeURIComponent(doc.identifier)}/${file.name
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;
      const licence = (meta.metadata?.licenseurl || doc.licenseurl || "").toLowerCase();
      return {
        identifier: doc.identifier,
        title: (doc.title || meta.metadata?.title || doc.identifier).slice(0, 200),
        description: firstText(doc.description),
        year: Number(doc.year ?? meta.metadata?.year ?? 0) || null,
        streamUrl,
        poster: `${ARCHIVE}/services/img/${encodeURIComponent(doc.identifier)}`,
        pageUrl: `${ARCHIVE}/details/${encodeURIComponent(doc.identifier)}`,
        license: licence.includes("creativecommons") ? "cc" : "public-domain",
      };
    } catch {
      return null;
    }
  });

  let imported = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of resolved) {
    if (!item) {
      skipped++;
      continue;
    }
    if (isCuratedOut(item.title, item.description)) {
      skipped++;
      continue;
    }
    const existing = await q<{ id: string }>(
      `select id from items where provider = 'archive' and external_id = $1 limit 1`,
      [`${section}:${item.identifier}`]
    );
    await q(
      `insert into items
        (provider, external_id, title, section, kind, stream_url, page_url, poster, description,
         year, license, is_demo, url_hash, status)
       values ('archive',$1,$2,$3,'vod',$4,$5,$6,$7,$8,$9,false,$10,'unknown')
       on conflict (provider, external_id) where external_id is not null do update set
         title = excluded.title, stream_url = excluded.stream_url, page_url = excluded.page_url,
         poster = excluded.poster, description = excluded.description, year = excluded.year,
         license = excluded.license, is_active = true, updated_at = now()`,
      [
        `${section}:${item.identifier}`,
        item.title,
        section,
        item.streamUrl,
        item.pageUrl,
        item.poster,
        item.description,
        item.year,
        item.license,
        urlHash(item.streamUrl),
      ]
    );
    if (existing.length) updated++;
    else imported++;
  }

  await setSetting(`library_refresh_${section}`, new Date().toISOString());
  return { section, imported, updated, skipped };
}

export async function libraryIsStale(hours = 6): Promise<boolean> {
  const last = await getSetting("library_refresh_movies");
  if (!last) return true;
  return Date.now() - new Date(last).getTime() > hours * 3600 * 1000;
}

export async function refreshLibrary(force = false): Promise<LibraryResult[]> {
  if (!force && !(await libraryIsStale())) return [];
  const results: LibraryResult[] = [];
  for (const section of LIBRARY_SECTIONS) {
    try {
      results.push(await refreshLibrarySection(section));
    } catch (err) {
      results.push({
        section,
        imported: 0,
        updated: 0,
        skipped: 0,
        ...{ error: (err as Error).message },
      } as LibraryResult);
    }
  }
  return results;
}
