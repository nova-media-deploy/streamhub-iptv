import { getSetting, setSetting } from "./db";

const KEY = process.env.SPORTSDB_KEY || "123";
const BASE = `https://www.thesportsdb.com/api/v1/json/${KEY}`;

export type Fixture = {
  id: string;
  league: string;
  leagueId: string | null;
  leagueBadge: string | null;
  home: string;
  away: string;
  homeBadge: string | null;
  awayBadge: string | null;
  kickoff: string | null;
  dateLocal: string | null;
  status: string | null;
  homeScore: number | null;
  awayScore: number | null;
  venue: string | null;
  tvStation: string | null;
  leagueWebsite: string | null;
};

type RawEvent = Record<string, unknown>;

function str(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s && s !== "null" ? s : null;
}

function num(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

async function fetchJson(url: string, timeoutMs = 15000): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctl.signal,
      cache: "no-store",
      headers: { "User-Agent": "StreamHub/1.0", Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Fixtures API responded with HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function dateString(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

async function leagueWebsites(leagueIds: string[]): Promise<Record<string, string>> {
  const cachedRaw = await getSetting("football_league_sites");
  let cached: Record<string, string> = {};
  try {
    cached = cachedRaw ? JSON.parse(cachedRaw) : {};
  } catch {
    cached = {};
  }
  const missing = leagueIds.filter((id) => id && !cached[id]).slice(0, 8);
  for (const id of missing) {
    try {
      const data = (await fetchJson(`${BASE}/lookupleague.php?id=${id}`)) as {
        leagues?: Array<{ strWebsite?: string }>;
      };
      const site = str(data?.leagues?.[0]?.strWebsite);
      cached[id] = site ? (site.startsWith("http") ? site : `https://${site}`) : "";
    } catch {
      cached[id] = "";
    }
  }
  await setSetting("football_league_sites", JSON.stringify(cached));
  return cached;
}

export type FixturesPayload = {
  days: Array<{ date: string; fixtures: Fixture[] }>;
  fetchedAt: string;
  source: string;
  error?: string;
};

export async function fetchFixtures(force = false): Promise<FixturesPayload> {
  const cachedAt = await getSetting("football_cache_at");
  const cachedRaw = await getSetting("football_cache");
  if (!force && cachedAt && cachedRaw) {
    const age = Date.now() - new Date(cachedAt).getTime();
    if (age < 10 * 60 * 1000) {
      try {
        return JSON.parse(cachedRaw) as FixturesPayload;
      } catch {
        /* fall through to refresh */
      }
    }
  }

  const days: Array<{ date: string; fixtures: Fixture[] }> = [];
  const rawEvents: RawEvent[] = [];
  const errors: string[] = [];

  for (let offset = 0; offset <= 2; offset++) {
    const date = dateString(offset);
    try {
      const data = (await fetchJson(`${BASE}/eventsday.php?d=${date}&s=Soccer`)) as {
        events?: RawEvent[];
      };
      for (const ev of data?.events ?? []) rawEvents.push(ev);
    } catch (err) {
      errors.push(`${date}: ${(err as Error).message}`);
    }
  }

  const leagueIds = Array.from(
    new Set(rawEvents.map((ev) => str(ev.idLeague)).filter((x): x is string => !!x))
  );
  const sites = await leagueWebsites(leagueIds);

  const fixtures: Fixture[] = rawEvents
    .map((ev) => {
      const leagueId = str(ev.idLeague);
      return {
        id: String(ev.idEvent ?? ""),
        league: str(ev.strLeague) ?? "Football",
        leagueId,
        leagueBadge: str(ev.strLeagueBadge),
        home: str(ev.strHomeTeam) ?? "",
        away: str(ev.strAwayTeam) ?? "",
        homeBadge: str(ev.strHomeTeamBadge),
        awayBadge: str(ev.strAwayTeamBadge),
        kickoff: str(ev.strTimestamp),
        dateLocal: str(ev.dateEventLocal) ?? str(ev.dateEvent),
        status: str(ev.strStatus),
        homeScore: num(ev.intHomeScore),
        awayScore: num(ev.intAwayScore),
        venue: str(ev.strVenue),
        tvStation: str(ev.strTVStation),
        leagueWebsite: leagueId ? sites[leagueId] || null : null,
      };
    })
    .filter((f) => f.home && f.away && f.kickoff)
    .sort((a, b) => String(a.kickoff).localeCompare(String(b.kickoff)));

  for (let offset = 0; offset <= 2; offset++) {
    const date = dateString(offset);
    days.push({
      date,
      fixtures: fixtures.filter((f) => String(f.kickoff).slice(0, 10) === date),
    });
  }

  const payload: FixturesPayload = {
    days,
    fetchedAt: new Date().toISOString(),
    source: "thesportsdb.com",
    ...(errors.length ? { error: errors.join(" | ").slice(0, 500) } : {}),
  };
  await setSetting("football_error", payload.error ?? "");

  await setSetting("football_cache", JSON.stringify(payload));
  await setSetting("football_cache_at", payload.fetchedAt);
  return payload;
}
