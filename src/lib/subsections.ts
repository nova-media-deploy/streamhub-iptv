export type SubSection = { key: string; ar: string; en: string; pattern: string };

export const SPORTS_SUBS: SubSection[] = [
  { key: "football", ar: "كرة القدم", en: "Football", pattern: "(football|futbol|soccer|fifa|كورة|كره)" },
  { key: "basketball", ar: "كرة السلة", en: "Basketball", pattern: "(basket|nba|سلة)" },
  { key: "tennis", ar: "تنس", en: "Tennis", pattern: "(tennis|تنس)" },
  { key: "combat", ar: "قتالية", en: "Combat", pattern: "(boxing|ufc|mma|fight|ملاكمة)" },
  { key: "motorsport", ar: "سيارات", en: "Motorsport", pattern: "(motor|racing|f1|nascar|rally)" },
];

export function subPattern(key: string | undefined): string | undefined {
  if (!key) return undefined;
  return SPORTS_SUBS.find((s) => s.key === key)?.pattern;
}

export const WRESTLING_PROMOS: SubSection[] = [
  { key: "wwe", ar: "WWE", en: "WWE", pattern: "(wwe)" },
  { key: "aew", ar: "AEW", en: "AEW", pattern: "(aew|all elite)" },
  { key: "njpw", ar: "NJPW", en: "NJPW", pattern: "(njpw|new japan)" },
  { key: "tna", ar: "TNA", en: "TNA", pattern: "(tna|impact)" },
  { key: "roh", ar: "ROH", en: "ROH", pattern: "(roh|ring of honor)" },
  { key: "mlw", ar: "MLW", en: "MLW", pattern: "(mlw|major league)" },
];

export const WRESTLING_OFFICIAL = [
  { ar: "جدول أحداث WWE", en: "WWE events", url: "https://www.wwe.com/events" },
  { ar: "جدول أحداث AEW", en: "AEW events", url: "https://www.allelitewrestling.com/aew-events" },
  { ar: "جدول أحداث NJPW", en: "NJPW schedule", url: "https://www.njpw1972.com/schedule/" },
];

export function promoPattern(key: string | undefined): string | undefined {
  if (!key) return undefined;
  return WRESTLING_PROMOS.find((p) => p.key === key)?.pattern;
}
