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
    key: "iptvorg-sa",
    name: "IPTV-org · السعودية",
    url: "https://iptv-org.github.io/iptv/countries/sa.m3u",
    note: "قنوات السعودية المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-ae",
    name: "IPTV-org · الإمارات",
    url: "https://iptv-org.github.io/iptv/countries/ae.m3u",
    note: "قنوات الإمارات المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-qa",
    name: "IPTV-org · قطر",
    url: "https://iptv-org.github.io/iptv/countries/qa.m3u",
    note: "قنوات قطر المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-kw",
    name: "IPTV-org · الكويت",
    url: "https://iptv-org.github.io/iptv/countries/kw.m3u",
    note: "قنوات الكويت المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-jo",
    name: "IPTV-org · الأردن",
    url: "https://iptv-org.github.io/iptv/countries/jo.m3u",
    note: "قنوات الأردن المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-ma",
    name: "IPTV-org · المغرب",
    url: "https://iptv-org.github.io/iptv/countries/ma.m3u",
    note: "قنوات المغرب المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-dz",
    name: "IPTV-org · الجزائر",
    url: "https://iptv-org.github.io/iptv/countries/dz.m3u",
    note: "قنوات الجزائر المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-tn",
    name: "IPTV-org · تونس",
    url: "https://iptv-org.github.io/iptv/countries/tn.m3u",
    note: "قنوات تونس المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-lb",
    name: "IPTV-org · لبنان",
    url: "https://iptv-org.github.io/iptv/countries/lb.m3u",
    note: "قنوات لبنان المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-iq",
    name: "IPTV-org · العراق",
    url: "https://iptv-org.github.io/iptv/countries/iq.m3u",
    note: "قنوات العراق المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-sy",
    name: "IPTV-org · سوريا",
    url: "https://iptv-org.github.io/iptv/countries/sy.m3u",
    note: "قنوات سوريا المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-ps",
    name: "IPTV-org · فلسطين",
    url: "https://iptv-org.github.io/iptv/countries/ps.m3u",
    note: "قنوات فلسطين المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-sd",
    name: "IPTV-org · السودان",
    url: "https://iptv-org.github.io/iptv/countries/sd.m3u",
    note: "قنوات السودان المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-ly",
    name: "IPTV-org · ليبيا",
    url: "https://iptv-org.github.io/iptv/countries/ly.m3u",
    note: "قنوات ليبيا المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-ye",
    name: "IPTV-org · اليمن",
    url: "https://iptv-org.github.io/iptv/countries/ye.m3u",
    note: "قنوات اليمن المفتوحة (بدون باقات مدفوعة).",
    section: "live",
  },
  {
    key: "iptvorg-arabic",
    name: "IPTV-org · Arabic",
    url: "https://iptv-org.github.io/iptv/languages/ara.m3u",
    note: "كل القنوات الناطقة بالعربية المفتوحة.",
    section: "live",
  },
  {
    key: "iptvorg-sports",
    name: "IPTV-org · Sports",
    url: "https://iptv-org.github.io/iptv/categories/sports.m3u",
    note: "قنوات رياضية مفتوحة فقط؛ الباقات المدفوعة تُستبعد بالفلتر.",
    section: "sports",
  },
  {
    key: "iptvorg-music",
    name: "IPTV-org · Music",
    url: "https://iptv-org.github.io/iptv/categories/music.m3u",
    note: "قنوات موسيقى مفتوحة.",
    section: "entertainment",
  },
];
