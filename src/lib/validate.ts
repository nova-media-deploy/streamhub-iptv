import crypto from "node:crypto";
import { q } from "./db";

export type CheckResult = { ok: boolean; error?: string; checkedAt: string };

export async function checkStream(url: string, timeoutMs = 9000): Promise<CheckResult> {
  const checkedAt = new Date().toISOString();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: ctl.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": "StreamHub/1.0 (+stream check)",
        Accept: "*/*",
        Range: "bytes=0-4095",
      },
    });
    const type = (res.headers.get("content-type") || "").toLowerCase();
    if (!res.ok && res.status !== 206) {
      return { ok: false, error: `HTTP ${res.status}`, checkedAt };
    }
    if (type.includes("text/html")) {
      return { ok: false, error: "Returns an HTML page, not a stream", checkedAt };
    }
    if (type.includes("mpegurl") || type.includes("m3u") || url.includes(".m3u8")) {
      const head = (await res.text()).slice(0, 400);
      if (!head.includes("#EXTM3U") && !head.includes("#EXT-X")) {
        return { ok: false, error: "Invalid HLS playlist", checkedAt };
      }
    }
    return { ok: true, checkedAt };
  } catch (err) {
    const e = err as Error;
    const reason = e.name === "AbortError" ? "Timeout" : e.message || "Network error";
    return { ok: false, error: reason, checkedAt };
  } finally {
    clearTimeout(timer);
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return out;
}

export type ValidateSummary = { checked: number; ok: number; broken: number; remaining: number };

export async function validateBatch(limit = 30, staleMinutes = 15): Promise<ValidateSummary> {
  const stale = Math.max(staleMinutes, 1);
  const rows = await q<{ id: string; stream_url: string; source_id: string | null }>(
    `select id, stream_url, source_id from items
      where is_active = true
        and (last_checked_at is null or last_checked_at < now() - ($1 || ' minutes')::interval)
      order by last_checked_at nulls first, sort_weight desc
      limit $2`,
    [String(stale), limit]
  );

  let ok = 0;
  let broken = 0;
  const touchedSources = new Set<string>();

  await mapLimit(rows, 8, async (row) => {
    const result = await checkStream(row.stream_url);
    if (result.ok) ok++;
    else broken++;
    if (row.source_id) touchedSources.add(row.source_id);
    await q(
      `update items set status = $2, last_checked_at = now(), check_error = $3,
        last_ok_at = case when $2 = 'ok' then now() else last_ok_at end, updated_at = now()
       where id = $1`,
      [row.id, result.ok ? "ok" : "broken", result.error ?? null]
    );
  });

  for (const sourceId of touchedSources) {
    await q(`update sources set last_validated_at = now() where id = $1`, [sourceId]);
  }

  const remaining = await q<{ c: string }>(
    `select count(*)::text as c from items where is_active = true
      and (last_checked_at is null or last_checked_at < now() - ($1 || ' minutes')::interval)`,
    [String(stale)]
  );

  return { checked: rows.length, ok, broken, remaining: Number(remaining[0]?.c ?? 0) };
}

export function urlHash(url: string): string {
  return crypto.createHash("sha256").update(url.trim()).digest("hex");
}
