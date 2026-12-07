import crypto from "node:crypto";
import { q, q1, getSetting, setSetting } from "./db";
import { fetchPlaylist, parseM3U } from "./m3u";
import { importXtream } from "./xtream";
import { decryptSecret } from "./crypto";
import { sectionFromGroup } from "./sections";
import { validateBatch } from "./validate";
import { refreshLibrary } from "./library";
import { fetchFixtures } from "./football";
import { filterFreeToAir } from "./fta";
import { enrichFromTvmaze } from "./tvmaze";
import { refreshUpcoming } from "./upcoming";
import { refreshAnime } from "./anime";
import { refreshWikidata } from "./wikidata";

export type RefreshOutcome = {
  ok: boolean;
  message: string;
  imported: number;
  updated: number;
  duplicates: number;
  removed: number;
};

type SourceRow = {
  id: string;
  name: string;
  kind: "m3u" | "xtream";
  url: string;
  username: string | null;
  password_enc: string | null;
  filter_mode: string | null;
};

type Entry = {
  externalId: string | null;
  title: string;
  url: string;
  group: string | null;
  logo: string | null;
  country: string | null;
  language: string | null;
  section: string;
  kind: "live" | "vod";
  needsReview?: boolean;
};

export async function refreshSource(sourceId: string): Promise<RefreshOutcome> {
  const source = await q1<SourceRow>(
    `select id, name, kind, url, username, password_enc, filter_mode from sources where id = $1`,
    [sourceId]
  );
  if (!source) {
    return { ok: false, message: "Source not found", imported: 0, updated: 0, duplicates: 0, removed: 0 };
  }

  const startedAt = new Date().toISOString();
  const logRow = await q1<{ id: string }>(
    `insert into import_logs (source_id, source_name, status) values ($1, $2, 'running') returning id`,
    [source.id, source.name]
  );

  let entries: Entry[] = [];
  try {
    if (source.kind === "xtream") {
      if (!source.password_enc) throw new Error("Xtream password is missing");
      const password = await decryptSecret(source.password_enc);
      const channels = await importXtream({
        base: source.url,
        username: source.username ?? "",
        password,
      });
      entries = channels.map((c) => ({
        externalId: c.externalId,
        title: c.title,
        url: c.url,
        group: c.group,
        logo: c.logo,
        country: null,
        language: null,
        section: c.section,
        kind: c.kind,
      }));
    } else {
      const body = await fetchPlaylist(source.url);
      entries = parseM3U(body, source.url).map((e) => ({
        externalId: null,
        title: e.name,
        url: e.url,
        group: e.group,
        logo: e.logo,
        country: e.country,
        language: e.language,
        section: sectionFromGroup(e.group, e.name),
        kind: "live" as const,
      }));
    }
  } catch (err) {
    const message = (err as Error).message;
    await q(
      `update sources set last_refreshed_at = now(), last_refresh_status = 'error',
        last_refresh_message = $2, updated_at = now() where id = $1`,
      [source.id, message]
    );
    if (logRow) {
      await q(
        `update import_logs set finished_at = now(), status = 'error', message = $2 where id = $1`,
        [logRow.id, message]
      );
    }
    return { ok: false, message, imported: 0, updated: 0, duplicates: 0, removed: 0 };
  }

  let droppedByFilter = 0;
  if (source.filter_mode === "fta") {
    const filtered = filterFreeToAir(entries);
    // live channels keep their inferred section (sport, news, wrestling...) and the live
    // page lists every live-kind item regardless of section
    entries = filtered.kept.map((e) => ({
      ...e,
      section: e.kind === "live" ? sectionFromGroup(e.group, e.title) : e.section,
    }));
    droppedByFilter = filtered.dropped;
  }

  const seen = new Set<string>();
  let imported = 0;
  let updated = 0;
  let duplicates = 0;

  for (const entry of entries) {
    const hash = crypto.createHash("sha256").update(entry.url.trim()).digest("hex");
    if (seen.has(hash)) {
      duplicates++;
      continue;
    }
    seen.add(hash);
    const existing = await q<{ id: string }>(
      `select id from items where source_id = $1 and url_hash = $2 limit 1`,
      [source.id, hash]
    );
    await q(
      `insert into items
        (source_id, provider, external_id, title, section, kind, stream_url, poster, country,
         language, group_title, url_hash, is_demo, status, needs_review)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,false,'unknown',$13)
       on conflict (source_id, url_hash) where source_id is not null do update set
         title = excluded.title, section = excluded.section, kind = excluded.kind,
         poster = coalesce(excluded.poster, items.poster),
         country = coalesce(excluded.country, items.country),
         language = coalesce(excluded.language, items.language),
         group_title = excluded.group_title, is_active = true,
         needs_review = excluded.needs_review, updated_at = now()`,
      [
        source.id,
        source.kind,
        entry.externalId,
        entry.title,
        entry.section,
        entry.kind,
        entry.url,
        entry.logo,
        entry.country,
        entry.language,
        entry.group,
        hash,
        entry.needsReview ?? false,
      ]
    );
    if (existing.length) updated++;
    else imported++;
  }

  const removedRows = await q<{ id: string }>(
    `update items set is_active = false, updated_at = now()
      where source_id = $1 and updated_at < $2 and is_active = true returning id`,
    [source.id, startedAt]
  );

  const filterNote = droppedByFilter ? `, ${droppedByFilter} dropped by the free-to-air filter` : "";
  const message = `${imported} new, ${updated} updated, ${duplicates} duplicates skipped, ${removedRows.length} removed${filterNote}`;
  await q(
    `update sources set last_refreshed_at = now(), last_refresh_status = 'ok',
      last_refresh_message = $2,
      item_count = (select count(*) from items where source_id = $1 and is_active = true),
      updated_at = now() where id = $1`,
    [source.id, message]
  );
  if (logRow) {
    await q(
      `update import_logs set finished_at = now(), status = 'ok', imported = $2, updated = $3,
        skipped = $4, duplicates = $5, message = $6 where id = $1`,
      [logRow.id, imported, updated, removedRows.length, duplicates, message]
    );
  }

  return {
    ok: true,
    message,
    imported,
    updated,
    duplicates,
    removed: removedRows.length,
  };
}

export async function refreshNewCatalogue(): Promise<{ imported: number; updated: number }> {
  try {
    return await refreshUpcoming();
  } catch {
    return { imported: 0, updated: 0 };
  }
}

export async function refreshAnimeCatalogue(): Promise<{ imported: number; updated: number }> {
  try {
    return await refreshAnime();
  } catch {
    return { imported: 0, updated: 0 };
  }
}

/** Collapse duplicate live channels that different lists carry under the same name. */
export async function dedupeLive(): Promise<number> {
  const removed = await q<{ id: string }>(
    `with ranked as (
       select id, row_number() over (
         partition by lower(btrim(regexp_replace(regexp_replace(title,
           '\\s*[\\(\\[]?(1080p|720p|576p|540p|480p|360p|4k|uhd|fhd|hd|sd)[\\)\\]]?', '', 'gi'),
           '\\s*[\\(\\[](geo-blocked|not 24/7|not 24-7)[\\)\\]]', '', 'gi')))
         order by last_ok_at desc nulls last, (status = 'ok') desc, is_active desc, created_at asc
       ) as rn
       from items where kind = 'live'
     )
     delete from items where id in (select id from ranked where rn > 1) returning id`
  );
  return removed.length;
}

export async function refreshWikidataRails(): Promise<{ imported: number; updated: number }> {
  try {
    return await refreshWikidata();
  } catch {
    return { imported: 0, updated: 0 };
  }
}

export async function refreshMetadata(): Promise<{ updated: number; checked: number }> {
  try {
    return await enrichFromTvmaze(15);
  } catch {
    return { updated: 0, checked: 0 };
  }
}

export async function refreshAllSources(force = false, staleMinutes = 15): Promise<RefreshOutcome[]> {
  const sources = await q<{ id: string; last_refreshed_at: string | null }>(
    `select id, last_refreshed_at from sources where is_active = true`
  );
  const results: RefreshOutcome[] = [];
  for (const source of sources) {
    const stale =
      !source.last_refreshed_at ||
      Date.now() - new Date(source.last_refreshed_at).getTime() > staleMinutes * 60 * 1000;
    if (!force && !stale) continue;
    try {
      results.push(await refreshSource(source.id));
    } catch (err) {
      results.push({
        ok: false,
        message: (err as Error).message,
        imported: 0,
        updated: 0,
        duplicates: 0,
        removed: 0,
      });
    }
  }
  return results;
}

export type AutoRefreshResult = {
  skipped: boolean;
  sources: RefreshOutcome[];
  library: Array<{ section: string; imported: number; updated: number }>;
  validation: { checked: number; ok: number; broken: number; remaining: number } | null;
  fixtures: number;
  finishedAt: string;
};

export async function runAutoRefresh(force = false): Promise<AutoRefreshResult> {
  const lock = await getSetting("auto_refresh_lock_at");
  if (!force && lock && Date.now() - new Date(lock).getTime() < 90 * 1000) {
    return {
      skipped: true,
      sources: [],
      library: [],
      validation: null,
      fixtures: 0,
      finishedAt: new Date().toISOString(),
    };
  }
  await setSetting("auto_refresh_lock_at", new Date().toISOString());

  const sources = await refreshAllSources(force);
  await dedupeLive().catch(() => 0);
  const library = await refreshLibrary(force);
  const metadata = await refreshMetadata().catch(() => ({ updated: 0, checked: 0 }));
  const upcoming = await refreshNewCatalogue().catch(() => ({ imported: 0, updated: 0 }));
  const validation = await validateBatch(45, 15).catch(() => null);
  if (validation) await setSetting("last_validation_at", new Date().toISOString());

  let fixtures = 0;
  try {
    const payload = await fetchFixtures(force);
    fixtures = payload.days.reduce((sum, day) => sum + day.fixtures.length, 0);
  } catch {
    fixtures = 0;
  }

  const finishedAt = new Date().toISOString();
  await setSetting("auto_refresh_at", finishedAt);
  await setSetting(
    "auto_refresh_summary",
    JSON.stringify({
      sources: sources.length,
      imported: sources.reduce((s, r) => s + r.imported, 0),
      validation,
      fixtures,
      library: library.length,
      metadata,
      upcoming,
    })
  );

  return { skipped: false, sources, library, validation, fixtures, finishedAt };
}

export type StatusSnapshot = {
  lastRefreshAt: string | null;
  lastValidationAt: string | null;
  totals: { items: number; live: number; vod: number; ok: number; broken: number; unknown: number };
  sections: Record<string, number>;
  sources: Array<{
    id: string;
    name: string;
    kind: string;
    isActive: boolean;
    items: number;
    ok: number;
    broken: number;
    lastRefreshedAt: string | null;
    lastRefreshStatus: string | null;
    lastRefreshMessage: string | null;
    lastValidatedAt: string | null;
  }>;
  fixtures: { fetchedAt: string | null; count: number };
};

export async function statusSnapshot(): Promise<StatusSnapshot> {
  const totalsRow = await q1<Record<string, string>>(
    `select count(*)::text as items,
            count(*) filter (where kind = 'live')::text as live,
            count(*) filter (where kind = 'vod')::text as vod,
            count(*) filter (where status = 'ok')::text as ok,
            count(*) filter (where status = 'broken')::text as broken,
            count(*) filter (where status = 'unknown')::text as unknown
       from items where is_active = true`
  );

  const sectionRows = await q<{ section: string; c: string }>(
    `select section, count(*)::text as c from items where is_active = true group by section`
  );

  const sourceRows = await q<Record<string, unknown>>(
    `select s.id, s.name, s.kind, s.is_active,
            (select count(*) from items i where i.source_id = s.id and i.is_active)::text as items,
            (select count(*) from items i where i.source_id = s.id and i.is_active and i.status='ok')::text as ok,
            (select count(*) from items i where i.source_id = s.id and i.is_active and i.status='broken')::text as broken,
            s.last_refreshed_at, s.last_refresh_status, s.last_refresh_message, s.last_validated_at
       from sources s order by s.created_at asc`
  );

  const footballAt = await getSetting("football_cache_at");
  let fixtureCount = 0;
  const footballRaw = await getSetting("football_cache");
  if (footballRaw) {
    try {
      const parsed = JSON.parse(footballRaw) as { days?: Array<{ fixtures: unknown[] }> };
      fixtureCount = (parsed.days ?? []).reduce((sum, d) => sum + (d.fixtures?.length ?? 0), 0);
    } catch {
      fixtureCount = 0;
    }
  }

  return {
    lastRefreshAt: await getSetting("auto_refresh_at"),
    lastValidationAt: await getSetting("last_validation_at"),
    totals: {
      items: Number(totalsRow?.items ?? 0),
      live: Number(totalsRow?.live ?? 0),
      vod: Number(totalsRow?.vod ?? 0),
      ok: Number(totalsRow?.ok ?? 0),
      broken: Number(totalsRow?.broken ?? 0),
      unknown: Number(totalsRow?.unknown ?? 0),
    },
    sections: Object.fromEntries(sectionRows.map((r) => [r.section, Number(r.c)])),
    sources: sourceRows.map((s) => ({
      id: String(s.id),
      name: String(s.name),
      kind: String(s.kind),
      isActive: Boolean(s.is_active),
      items: Number(s.items ?? 0),
      ok: Number(s.ok ?? 0),
      broken: Number(s.broken ?? 0),
      lastRefreshedAt: (s.last_refreshed_at as string) ?? null,
      lastRefreshStatus: (s.last_refresh_status as string) ?? null,
      lastRefreshMessage: (s.last_refresh_message as string) ?? null,
      lastValidatedAt: (s.last_validated_at as string) ?? null,
    })),
    fixtures: { fetchedAt: footballAt, count: fixtureCount },
  };
}
