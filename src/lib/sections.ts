import type { Section } from "./types";

type Rule = { section: Section; words: string[] };

const RULES: Rule[] = [
  { section: "wrestling", words: ["wrestling", "wwe", "aew", "njpw", "مصارعة", "مصارعه"] },
  { section: "news", words: ["news", "أخبار", "اخبار", "إخبارية", "اخبارية", "info", "معلومات"] },
  {
    section: "sports",
    words: [
      "sport", "sports", "رياضة", "رياضه", "كورة", "كوره", "مباريات", "bein", "dazn", "fifa",
      "ufc", "boxing", "ملاكمة", "mma",
      "arryadia", "الرياضية", "eptv", "dubai sports", "sharjah sports", "abu dhabi sports",
      "oman sport", "kuwait sport", "al kass", "nile sport", "النيل للرياضة", "iraqiya sport",
      "tunisia sport", "servus",
    ],
  },
  { section: "anime", words: ["anime", "أنيمي", "انيمي", "كرتون", "cartoon", "animation"] },
  { section: "movies", words: ["movie", "movies", "film", "films", "أفلام", "افلام", "سينما", "cinema", "vod", "classic", "كلاسيك"] },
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
