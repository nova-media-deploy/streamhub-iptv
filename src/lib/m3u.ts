export type M3UEntry = {
  name: string;
  url: string;
  group: string | null;
  logo: string | null;
  tvgId: string | null;
  country: string | null;
  language: string | null;
};

const ATTR_RE = /([a-zA-Z0-9_-]+)="([^"]*)"/g;

function parseAttrs(line: string): Record<string, string> {
  const out: Record<string, string> = {};
  let m: RegExpExecArray | null;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(line))) out[m[1].toLowerCase()] = m[2];
  return out;
}

function absolutize(url: string, base?: string): string | null {
  try {
    const u = new URL(url, base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function parseM3U(text: string, baseUrl?: string, max = 20000): M3UEntry[] {
  const clean = text.replace(/\r/g, "").replace(/^\uFEFF/, "");
  if (!clean.includes("#EXTM3U") && !clean.includes("#EXTINF")) {
    throw new Error("Not a valid M3U playlist (no #EXTM3U header found)");
  }
  const lines = clean.split("\n");
  const entries: M3UEntry[] = [];
  let pending: { attrs: Record<string, string>; name: string } | null = null;
  let groupOverride: string | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF")) {
      const attrs = parseAttrs(line);
      const commaIndex = line.lastIndexOf(",");
      const name = commaIndex > -1 ? line.slice(commaIndex + 1).trim() : "Unnamed";
      pending = { attrs, name: name || "Unnamed" };
      continue;
    }
    if (line.startsWith("#EXTGRP:")) {
      groupOverride = line.slice(8).trim() || null;
      continue;
    }
    if (line.startsWith("#")) continue;
    const url = absolutize(line, baseUrl);
    if (!url) continue;
    const attrs = pending?.attrs ?? {};
    entries.push({
      name: pending?.name || decodeURIComponent(url.split("/").pop() || "Unnamed"),
      url,
      group: groupOverride || attrs["group-title"] || attrs["group"] || null,
      logo: attrs["tvg-logo"] || attrs["logo"] || null,
      tvgId: attrs["tvg-id"] || null,
      country: attrs["tvg-country"] || attrs["country"] || null,
      language: attrs["tvg-language"] || attrs["language"] || null,
    });
    pending = null;
    groupOverride = null;
    if (entries.length >= max) break;
  }
  return entries;
}

export async function fetchPlaylist(url: string, timeoutMs = 30000): Promise<string> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": "StreamHub/1.0 (+playlist import)",
        Accept: "application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*",
      },
    });
    if (!res.ok) throw new Error(`Playlist responded with HTTP ${res.status}`);
    const body = await res.text();
    if (body.length > 25 * 1024 * 1024) throw new Error("Playlist is too large (over 25 MB)");
    return body;
  } finally {
    clearTimeout(timer);
  }
}
