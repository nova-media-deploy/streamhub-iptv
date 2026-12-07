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
