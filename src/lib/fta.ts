/**
 * Free-to-air filter for public IPTV index playlists.
 * Anything that looks like a paid tier, a premium sports package or a
 * subscription service is dropped before import. Names the filter cannot
 * decide on are imported but flagged for the owner to review.
 */

const BLOCKED: RegExp[] = [
  /\bbe\s*in\b/i,
  /\bbein\b/i,
  /\bssc\b/i,
  /\bosn\b/i,
  /\bshahid\b/i,
  /\bstarz\b/i,
  /\bshowtime\b/i,
  /\bdazn\b/i,
  /\bespn\b/i,
  /\bcanal\s*\+/i,
  /\bsky\s*(sport|cinema|calcio|bundesliga|premier)/i,
  /\bmbc\s*(drama|action|masr\s*2|bollywood|max|plus|variety|5)/i,
  /\bnetflix\b/i,
  /\bdisney\s*\+?/i,
  /\bprime\s*video\b/i,
  /\bhbo\b/i,
  /\bppv\b/i,
  /\bvip\b/i,
  /\bpremium\b/i,
  /\bpay\s*per\s*view\b/i,
  /\bsubscription\b/i,
  /\b4k\s*(uhd|premium|plus)\b/i,
  /\b(iflix|viu|tod|starzplay|watch\s*it|jadwal)\b/i,
  /\bwwe\s*network\b/i,
  /\bsuper\s*sport\b/i,
  /\bsport\s*tv\s*\d*\b/i,
  /\bsporttv\b/i,
  /\btnt\s*sports?\b/i,
  /\bfox\s*sports?\b/i,
  /\beleven\s*sports?\b/i,
  /\barena\s*sport\b/i,
  /\bviaplay\b/i,
  /\bantena\s*play\b/i,
  /\beurosport\b/i,
  /\btivibu\b/i,
  /\bdigiturk\b/i,
  /\bd-?\s*smart\b/i,
  /\bpeacock\b/i,
  /\bapple\s*tv\b/i,
  /\bmax\s*(original|hd\s*premium)\b/i,
  /\b5\s*(sport|plus|max|gold|live|stars)\b/i,
  /\b(canal\+?\s*sport|movistar\s*plus|sky\s*sport\s*(f1|football|main\s*event))/i,
];

/** Names worth a human look: they may be a paid tier or a regional variant. */
const REVIEW: RegExp[] = [
  /\bsport\b/i,
  /\barena\b/i,
  /\bextra\b/i,
  /\bplus\b/i,
  /\bmax\b/i,
  /\bcinema\b/i,
  /\bmovie(s)?\b/i,
  /\bseries\b/i,
];

/**
 * The same blocklist as a Postgres regular expression (case-insensitive `~*`).
 * Used as a query-time guard and for purging rows imported before the list grew,
 * so a name blocked today cannot stay visible just because it was imported earlier.
 */
export const BLOCKED_SQL = String.raw`\y(be\s*in|bein|ssc|osn|shahid|starz|showtime|dazn|espn|canal\s*\+|sky\s*(sport|cinema|calcio|bundesliga|premier)|mbc\s*(drama|action|masr\s*2|bollywood|max|plus|variety|5)|netflix|disney|prime\s*video|hbo|ppv|vip|premium|pay\s*per\s*view|subscription|iflix|viu|tod|starzplay|watch\s*it|jadwal|wwe\s*network|super\s*sport|sport\s*tv\s*[0-9]*|sporttv|tnt\s*sports?|fox\s*sports?|eleven\s*sports?|arena\s*sport|viaplay|antena\s*play|eurosport|tivibu|digiturk|d-?\s*smart|peacock|apple\s*tv|max\s*(original|hd\s*premium)|movistar\s*plus|5\s*(sport|plus|max|gold|live|stars))\y`;

export function isBlockedChannel(name: string, group: string | null): boolean {
  const haystack = `${name} ${group ?? ""}`;
  return BLOCKED.some((re) => re.test(haystack));
}

export function needsReview(name: string, group: string | null): boolean {
  const haystack = `${name} ${group ?? ""}`;
  return REVIEW.some((re) => re.test(haystack));
}

export function filterFreeToAir<T extends { title: string; group: string | null }>(
  entries: T[]
): { kept: Array<T & { needsReview: boolean }>; dropped: number; flagged: number } {
  const kept: Array<T & { needsReview: boolean }> = [];
  let dropped = 0;
  let flagged = 0;
  for (const entry of entries) {
    if (isBlockedChannel(entry.title, entry.group)) {
      dropped += 1;
      continue;
    }
    const review = needsReview(entry.title, entry.group);
    if (review) flagged += 1;
    kept.push({ ...entry, needsReview: review });
  }
  return { kept, dropped, flagged };
}

// Titles that are not suitable for a general-audience Arabic IPTV page.
export const ADULT_SQL = String.raw`\y(strip|striptease|nude|nudity|naked|erotic|erotica|xxx|porn|adult|playboy|sexy|lingerie|bikini|escort)\y`;
