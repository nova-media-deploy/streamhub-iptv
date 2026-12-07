import { q, q1 } from "./db";
import { ADULT_SQL, BLOCKED_SQL } from "./fta";
import type { Item, Section } from "./types";

export type ListParams = {
  section?: Section | "all";
  q?: string;
  country?: string;
  language?: string;
  status?: "ok" | "broken" | "unknown";
  sort?: "newest" | "title" | "working";
  limit?: number;
  offset?: number;
  ids?: string[];
  providers?: string[];
  kind?: "live" | "vod";
  match?: string;
  activeOnly?: boolean;
};

const COLS = `id, source_id, provider, external_id, title, title_ar, section, kind, stream_url,
  page_url, poster, description, year, country, language, group_title, license, is_demo,
  url_hash, status, last_checked_at, last_ok_at, check_error, is_active, sort_weight, created_at,
  (select s.name from sources s where s.id = items.source_id) as source_name`;

export async function listItems(params: ListParams): Promise<{ items: Item[]; total: number }> {
  const where: string[] = [];
  const values: unknown[] = [];

  if (params.activeOnly !== false) where.push("is_active = true");
  if (params.section && params.section !== "all") {
    values.push(params.section);
    where.push(`section = $${values.length}`);
  }
  if (params.q) {
    values.push(`%${params.q.toLowerCase()}%`);
    where.push(
      `(lower(title) like $${values.length} or lower(coalesce(title_ar,'')) like $${values.length}
        or lower(coalesce(group_title,'')) like $${values.length})`
    );
  }
  if (params.country) {
    values.push(params.country);
    where.push(`country = $${values.length}`);
  }
  if (params.language) {
    values.push(params.language);
    where.push(`language = $${values.length}`);
  }
  if (params.status) {
    values.push(params.status);
    where.push(`status = $${values.length}`);
  }
  if (params.ids && params.ids.length) {
    values.push(params.ids);
    where.push(`id = any($${values.length}::uuid[])`);
  }
  values.push(BLOCKED_SQL);
  where.push(`title !~* $${values.length}`);
  values.push(ADULT_SQL);
  where.push(`title !~* $${values.length}`);

  if (params.match) {
    values.push(params.match);
    where.push(`(title ~* $${values.length} or coalesce(group_title,'') ~* $${values.length})`);
  }
  if (params.kind) {
    values.push(params.kind);
    where.push(`kind = $${values.length}`);
  }
  if (params.providers && params.providers.length) {
    values.push(params.providers);
    where.push(`provider = any($${values.length}::text[])`);
  }

  const clause = where.length ? `where ${where.join(" and ")}` : "";
  const limit = Math.min(params.limit ?? 60, 200);
  const offset = params.offset ?? 0;

  const order =
    params.sort === "title"
      ? "order by title asc"
      : params.sort === "working"
        ? "order by (status = 'ok') desc, sort_weight desc, title asc"
        : "order by sort_weight desc, created_at desc";

  values.push(limit, offset);
  const rows = await q<Item & { total: string }>(
    `select ${COLS}, count(*) over () as total from items ${clause} ${order}
      limit $${values.length - 1} offset $${values.length}`,
    values
  );

  const total = rows.length ? Number(rows[0].total) : 0;
  return {
    items: rows.map((row) => {
      const copy = { ...row } as Item & { total?: string };
      delete copy.total;
      return copy as Item;
    }),
    total,
  };
}

export async function getItem(id: string): Promise<Item | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return q1<Item>(`select ${COLS} from items where id = $1 limit 1`, [id]);
}

export async function relatedItems(item: Item, limit = 12): Promise<Item[]> {
  return q<Item>(
    `select ${COLS} from items where is_active = true and section = $1 and id <> $2
      order by sort_weight desc, created_at desc limit $3`,
    [item.section, item.id, limit]
  );
}

export async function matchCounts(
  section: Section,
  patterns: { key: string; pattern: string }[]
): Promise<Record<string, number>> {
  if (!patterns.length) return {};
  const n = patterns.length;
  const cols = patterns
    .map((_, i) => `count(*) filter (where (title ~* $${i + 2} or coalesce(description, '') ~* $${i + 2}))::text as c${i}`)
    .join(", ");
  const rows = await q<Record<string, string>>(
    `select ${cols} from items
      where is_active = true and section = $1
        and title !~* $${n + 2} and coalesce(group_title, '') !~* $${n + 2}`,
    [section, ...patterns.map((x) => x.pattern), BLOCKED_SQL]
  );
  const row = rows[0] ?? {};
  return Object.fromEntries(patterns.map((x, i) => [x.key, Number(row[`c${i}`] ?? 0)]));
}

export async function sectionCounts(): Promise<Record<string, number>> {
  const rows = await q<{ section: string; c: string }>(
    `select section, count(*)::text as c from items where is_active = true group by section`
  );
  return Object.fromEntries(rows.map((r) => [r.section, Number(r.c)]));
}

export async function statusCounts(): Promise<{ ok: number; broken: number; unknown: number }> {
  const rows = await q<{ status: string; c: string }>(
    `select status, count(*)::text as c from items where is_active = true group by status`
  );
  const map = Object.fromEntries(rows.map((r) => [r.status, Number(r.c)]));
  return { ok: map.ok ?? 0, broken: map.broken ?? 0, unknown: map.unknown ?? 0 };
}

export async function facets(
  section: Section
): Promise<{ countries: string[]; languages: string[] }> {
  const countries = await q<{ country: string }>(
    `select distinct country from items where is_active = true and section = $1
      and country is not null and country <> '' order by country limit 40`,
    [section]
  );
  const languages = await q<{ language: string }>(
    `select distinct language from items where is_active = true and section = $1
      and language is not null and language <> '' order by language limit 40`,
    [section]
  );
  return {
    countries: countries.map((c) => c.country),
    languages: languages.map((l) => l.language),
  };
}

export async function duplicates(): Promise<
  Array<{ url_hash: string; c: number; names: string[]; ids: string[] }>
> {
  const rows = await q<{ url_hash: string; c: string; names: string[]; ids: string[] }>(
    `select url_hash, count(*)::text as c,
            (array_agg(title order by title))[1:5] as names,
            (array_agg(id::text))[1:5] as ids
       from items where is_active = true
      group by url_hash having count(*) > 1
      order by count(*) desc limit 50`
  );
  return rows.map((r) => ({ ...r, c: Number(r.c) }));
}
