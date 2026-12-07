export type Section =
  | "live"
  | "movies"
  | "series"
  | "anime"
  | "wrestling"
  | "sports"
  | "news"
  | "entertainment"
  | "new";

export const SECTIONS: Section[] = [
  "live",
  "movies",
  "series",
  "anime",
  "wrestling",
  "sports",
  "news",
  "entertainment",
  "new",
];

export type Item = {
  id: string;
  source_id: string | null;
  provider: "demo" | "m3u" | "xtream" | "archive" | "manual";
  external_id: string | null;
  title: string;
  title_ar: string | null;
  section: Section;
  kind: "live" | "vod";
  stream_url: string;
  page_url: string | null;
  poster: string | null;
  description: string | null;
  year: number | null;
  country: string | null;
  language: string | null;
  group_title: string | null;
  license: string | null;
  is_demo: boolean;
  url_hash: string;
  status: "unknown" | "ok" | "broken";
  last_checked_at: string | null;
  last_ok_at: string | null;
  check_error: string | null;
  is_active: boolean;
  sort_weight: number;
  created_at: string;
  source_name?: string | null;
};

export type Source = {
  id: string;
  name: string;
  kind: "m3u" | "xtream";
  url: string;
  username: string | null;
  is_active: boolean;
  created_at: string;
  last_refreshed_at: string | null;
  last_refresh_status: string | null;
  last_refresh_message: string | null;
  item_count: number;
  last_validated_at: string | null;
  broken_count?: number;
  ok_count?: number;
};
