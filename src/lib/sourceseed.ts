export type SeedSource = {
  key: string;
  name: string;
  url: string;
  note: string;
  section: string;
};

/**
 * Pre-seeded public, free-to-air playlist sources. Every one of these is an
 * open index playlist, imported through the free-to-air filter: paid tiers,
 * premium sports and subscription services are dropped before import.
 */
export const SEED_SOURCES: SeedSource[] = [
  {
    key: "iptvorg-news",
    name: "IPTV-org · News",
    url: "https://iptv-org.github.io/iptv/categories/news.m3u",
    note: "قنوات إخبارية عامة مفتوحة من فهرس IPTV-org المفتوح.",
    section: "news",
  },
  {
    key: "iptvorg-egypt",
    name: "IPTV-org · Egypt",
    url: "https://iptv-org.github.io/iptv/countries/eg.m3u",
    note: "القنوات المصرية المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-documentary",
    name: "IPTV-org · Documentary",
    url: "https://iptv-org.github.io/iptv/categories/documentary.m3u",
    note: "قنوات وثائقية مفتوحة.",
    section: "entertainment",
  },
  {
    key: "iptvorg-kids",
    name: "IPTV-org · Kids",
    url: "https://iptv-org.github.io/iptv/categories/kids.m3u",
    note: "قنوات أطفال مفتوحة.",
    section: "entertainment",
  },
  {
    key: "iptvorg-music",
    name: "IPTV-org · Music",
    url: "https://iptv-org.github.io/iptv/categories/music.m3u",
    note: "قنوات موسيقى مفتوحة.",
    section: "entertainment",
  },
];
