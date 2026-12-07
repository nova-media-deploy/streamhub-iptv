import type { Section } from "./types";

type Rule = { section: Section; words: string[] };

const RULES: Rule[] = [
  { section: "news", words: ["news", "أخبار", "اخبار", "إخبارية", "اخبارية", "info", "معلومات"] },
  {
    section: "sports",
    words: ["sport", "sports", "رياضة", "رياضه", "كورة", "كوره", "مباريات", "bein", "dazn", "fifa"],
  },
  { section: "wrestling", words: ["wrestling", "wwe", "مصارعة", "مصارعه", "aew"] },
  { section: "anime", words: ["anime", "أنيمي", "انيمي", "كرتون", "cartoon", "animation"] },
  { section: "movies", words: ["movie", "movies", "film", "films", "أفلام", "افلام", "سينما", "cinema", "vod"] },
  { section: "series", words: ["series", "مسلسل", "مسلسلات", "دراما", "drama", "shows", "show"] },
  {
    section: "entertainment",
    words: ["music", "منوعات", "ترفيه", "entertainment", "comedy", "kids", "أطفال", "اطفال", "documentary", "وثائقي"],
  },
];

export function sectionFromGroup(group: string | null | undefined, name?: string | null): Section {
  const hay = `${group ?? ""} ${name ?? ""}`.toLowerCase();
  for (const rule of RULES) {
    if (rule.words.some((w) => hay.includes(w.toLowerCase()))) return rule.section;
  }
  return "live";
}

export function isSection(value: string): value is Section {
  return ["live", "movies", "series", "anime", "wrestling", "sports", "news", "entertainment", "new"].includes(
    value
  );
}
