import { q, setSetting } from "./db";
import { urlHash } from "./validate";

const ENDPOINT = "https://query.wikidata.org/sparql";
const UA = "StreamHub/1.0 (personal IPTV portal; contact ltekb3@mail.instinct.com)";

type Row = Record<string, { value: string }>;

const ARAB_COUNTRIES = `wd:Q79 wd:Q851 wd:Q1028 wd:Q948 wd:Q822 wd:Q810 wd:Q801 wd:Q878 wd:Q817 wd:Q786 wd:Q805 wd:Q858 wd:Q1049 wd:Q1025 wd:Q977`;

function filmsQuery(limit: number): string {
  return `SELECT ?item ?arLabel ?year (SAMPLE(?image) AS ?img) (SAMPLE(?site) AS ?official)
    (GROUP_CONCAT(DISTINCT ?genreLabel; separator="، ") AS ?genres) (SAMPLE(?article) AS ?art) WHERE {
    ?item wdt:P31 wd:Q11424 ; rdfs:label ?arLabel .
    FILTER(LANG(?arLabel) = "ar")
    { ?item wdt:P364 wd:Q13955 } UNION { ?item wdt:P495 ?c . VALUES ?c { ${ARAB_COUNTRIES} } }
    ?item wdt:P577 ?date . BIND(YEAR(?date) AS ?year) FILTER(?year >= 2015)
    OPTIONAL { ?item wdt:P18 ?image }
    OPTIONAL { ?item wdt:P856 ?site }
    OPTIONAL { ?item wdt:P136 ?g . ?g rdfs:label ?genreLabel . FILTER(LANG(?genreLabel) = "ar") }
    OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://ar.wikipedia.org/> }
  } GROUP BY ?item ?arLabel ?year ORDER BY DESC(?year) LIMIT ${limit}`;
}

function seriesQuery(limit: number): string {
  return `SELECT ?item ?arLabel ?year (SAMPLE(?image) AS ?img) (SAMPLE(?site) AS ?official)
    (GROUP_CONCAT(DISTINCT ?genreLabel; separator="، ") AS ?genres) (SAMPLE(?article) AS ?art) WHERE {
    ?item wdt:P31 wd:Q5398426 ; rdfs:label ?arLabel .
    FILTER(LANG(?arLabel) = "ar")
    { ?item wdt:P364 wd:Q13955 } UNION { ?item wdt:P495 ?c . VALUES ?c { ${ARAB_COUNTRIES} } }
    OPTIONAL { ?item wdt:P580 ?start . BIND(YEAR(?start) AS ?year) }
    OPTIONAL { ?item wdt:P577 ?date . BIND(YEAR(?date) AS ?year) }
    FILTER(BOUND(?year) && ?year >= 2012)
    OPTIONAL { ?item wdt:P18 ?image }
    OPTIONAL { ?item wdt:P856 ?site }
    OPTIONAL { ?item wdt:P136 ?g . ?g rdfs:label ?genreLabel . FILTER(LANG(?genreLabel) = "ar") }
    OPTIONAL { ?article schema:about ?item ; schema:isPartOf <https://ar.wikipedia.org/> }
  } GROUP BY ?item ?arLabel ?year ORDER BY DESC(?year) LIMIT ${limit}`;
}

async function sparql(query: string): Promise<Row[]> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 30000);
  try {
    const url = `${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      signal: ctl.signal,
      cache: "no-store",
      headers: { Accept: "application/sparql-results+json", "User-Agent": UA },
    });
    if (!res.ok) throw new Error(`Wikidata responded with HTTP ${res.status}`);
    const json = (await res.json()) as { results?: { bindings?: Row[] } };
    return json?.results?.bindings ?? [];
  } finally {
    clearTimeout(timer);
  }
}

function poster(image?: string): string | null {
  if (!image) return null;
  const file = image.split("Special:FilePath/")[1];
  if (!file) return null;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=480`;
}

function qid(uri: string): string {
  return uri.split("/").pop() ?? uri;
}

async function importRows(rows: Row[], section: "movies" | "series"): Promise<{ imported: number; updated: number }> {
  let imported = 0;
  let updated = 0;
  const seen = new Set<string>();

  for (const row of rows) {
    const uri = row.item?.value;
    const title = row.arLabel?.value?.trim();
    if (!uri || !title || seen.has(uri)) continue;
    seen.add(uri);
    const id = qid(uri);
    const official = row.official?.value;
    const article = row.art?.value;
    const link = official && /^https?:/i.test(official) ? official : article || uri;
    const genres = row.genres?.value || null;
    const year = row.year?.value ? Number(row.year.value) : null;
    const source = official ? null : "صفحة العمل على ويكيبيديا";
    const description = [genres, year ? String(year) : null, source].filter(Boolean).join(" · ") || null;

    const existing = await q<{ id: string }>(
      `select id from items where provider = 'wikidata' and external_id = $1 limit 1`,
      [`wd:${id}`]
    );
    await q(
      `insert into items
        (provider, external_id, title, title_ar, section, kind, stream_url, page_url, poster, description,
         year, language, group_title, license, is_demo, url_hash, status)
       values ('wikidata',$1,$2,$2,$3,'vod',$4,$4,$5,$6,$7,'ar',$8,'external',false,$9,'ok')
       on conflict (provider, external_id) where external_id is not null do update set
         title = excluded.title, title_ar = excluded.title_ar, stream_url = excluded.stream_url,
         page_url = excluded.page_url, poster = excluded.poster, description = excluded.description,
         year = excluded.year, group_title = excluded.group_title, is_active = true, updated_at = now()`,
      [
        `wd:${id}`,
        title.slice(0, 200),
        section,
        link,
        poster(row.img?.value),
        description,
        year,
        genres ? genres.split("، ")[0] : null,
        urlHash(link),
      ]
    );
    if (existing.length) updated += 1;
    else imported += 1;
  }
  return { imported, updated };
}

/**
 * Arabic films and series rails from Wikidata (free, no key). Each entry links to
 * the work's official site or its Arabic Wikipedia page; nothing here is playable.
 */
export async function refreshWikidata(): Promise<{ imported: number; updated: number }> {
  const [films, series] = await Promise.all([sparql(filmsQuery(160)), sparql(seriesQuery(120))]);
  const a = await importRows(films, "movies");
  const b = await importRows(series, "series");
  await setSetting("wikidata_refreshed_at", new Date().toISOString());
  return { imported: a.imported + b.imported, updated: a.updated + b.updated };
}
