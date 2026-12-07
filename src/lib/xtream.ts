import { sectionFromGroup } from "./sections";
import type { Section } from "./types";

export type XtreamConfig = { base: string; username: string; password: string };

export type XtreamChannel = {
  externalId: string;
  title: string;
  url: string;
  group: string | null;
  logo: string | null;
  section: Section;
  kind: "live" | "vod";
};

function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

async function api(
  cfg: XtreamConfig,
  params: Record<string, string>,
  timeoutMs = 25000
): Promise<unknown> {
  const search = new URLSearchParams({ username: cfg.username, password: cfg.password, ...params });
  const url = `${normalizeBase(cfg.base)}/player_api.php?${search.toString()}`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      cache: "no-store",
      headers: { "User-Agent": "StreamHub/1.0", Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Xtream API responded with HTTP ${res.status}`);
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error("Xtream API did not return JSON - check the URL and credentials");
    }
  } finally {
    clearTimeout(timer);
  }
}

type Category = { category_id: string | number; category_name: string };
type Stream = {
  stream_id?: number | string;
  name?: string;
  stream_icon?: string;
  category_id?: string | number;
  container_extension?: string;
  series_id?: number | string;
  cover?: string;
};

export async function importXtream(cfg: XtreamConfig): Promise<XtreamChannel[]> {
  const base = normalizeBase(cfg.base);
  const out: XtreamChannel[] = [];

  const [liveCats, liveStreams] = await Promise.all([
    api(cfg, { action: "get_live_categories" }).catch(() => []),
    api(cfg, { action: "get_live_streams" }).catch(() => []),
  ]);
  const catMap = new Map<string, string>();
  for (const c of (Array.isArray(liveCats) ? liveCats : []) as Category[]) {
    catMap.set(String(c.category_id), String(c.category_name ?? ""));
  }
  for (const s of (Array.isArray(liveStreams) ? liveStreams : []) as Stream[]) {
    if (s.stream_id === undefined) continue;
    const group = catMap.get(String(s.category_id)) ?? null;
    const title = String(s.name ?? "Live channel");
    out.push({
      externalId: `live:${s.stream_id}`,
      title,
      url: `${base}/live/${encodeURIComponent(cfg.username)}/${encodeURIComponent(cfg.password)}/${s.stream_id}.m3u8`,
      group,
      logo: s.stream_icon ?? null,
      section: sectionFromGroup(group, title),
      kind: "live",
    });
  }

  const [vodCats, vodStreams] = await Promise.all([
    api(cfg, { action: "get_vod_categories" }).catch(() => []),
    api(cfg, { action: "get_vod_streams" }).catch(() => []),
  ]);
  const vodCatMap = new Map<string, string>();
  for (const c of (Array.isArray(vodCats) ? vodCats : []) as Category[]) {
    vodCatMap.set(String(c.category_id), String(c.category_name ?? ""));
  }
  for (const s of (Array.isArray(vodStreams) ? vodStreams : []) as Stream[]) {
    if (s.stream_id === undefined) continue;
    const group = vodCatMap.get(String(s.category_id)) ?? null;
    const title = String(s.name ?? "VOD item");
    const ext = s.container_extension || "mp4";
    out.push({
      externalId: `vod:${s.stream_id}`,
      title,
      url: `${base}/movie/${encodeURIComponent(cfg.username)}/${encodeURIComponent(cfg.password)}/${s.stream_id}.${ext}`,
      group,
      logo: s.stream_icon ?? null,
      section: sectionFromGroup(group, title),
      kind: "vod",
    });
  }

  const [seriesCats, seriesList] = await Promise.all([
    api(cfg, { action: "get_series_categories" }).catch(() => []),
    api(cfg, { action: "get_series" }).catch(() => []),
  ]);
  const seriesCatMap = new Map<string, string>();
  for (const c of (Array.isArray(seriesCats) ? seriesCats : []) as Category[]) {
    seriesCatMap.set(String(c.category_id), String(c.category_name ?? ""));
  }
  for (const s of (Array.isArray(seriesList) ? seriesList : []) as Stream[]) {
    if (s.series_id === undefined) continue;
    const group = seriesCatMap.get(String(s.category_id)) ?? null;
    const title = String(s.name ?? "Series");
    out.push({
      externalId: `series:${s.series_id}`,
      title,
      url: `${base}/series/${encodeURIComponent(cfg.username)}/${encodeURIComponent(cfg.password)}/${s.series_id}.mp4`,
      group,
      logo: s.cover ?? null,
      section: "series",
      kind: "vod",
    });
  }

  return out;
}

export async function testXtream(cfg: XtreamConfig): Promise<{ ok: boolean; message: string }> {
  try {
    const info = (await api(cfg, {})) as { user_info?: { status?: string } };
    const status = info?.user_info?.status;
    if (status && status !== "Active") return { ok: false, message: `Account status: ${status}` };
    return { ok: true, message: "Xtream login accepted" };
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }
}
