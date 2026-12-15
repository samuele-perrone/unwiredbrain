/**
 * Pictures for story cards without using publishers' photos (see rights.ts): a free stock photo from Pexels that
 * matches the headline's key words, or our own topic artwork (components/feed/TopicArt.tsx). Pure, unit tested.
 */

export interface StockPhoto {
  src: string;
  /** Photographer's name and page (Pexels asks for credit). */
  by: string;
  byUrl: string;
  /** The photo's page on Pexels. */
  page: string;
  alt?: string;
}

/** A stable small number from a string (FNV-1a). */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Which of the 6 artwork designs a story gets. */
export const artVariant = (id: string) => hash(id) % 6;

/**
 * Stories where a generic photo could look careless or misleading (deaths, crimes, wars, disasters, abuse):
 * these always get the artwork.
 */
const SENSITIVE =
  /\b(kill|killed|killing|dead|death|deaths|dies|died|dying|murder\w*|stab\w*|shoot\w*|shot|gun\w*|rape\w*|abuse\w*|assault\w*|attack\w*|bomb\w*|terror\w*|war|wars|invasion|strike[sd]?|airstrike\w*|missile\w*|hostage\w*|funeral|suicide|crash\w*|fire|blaze|flood\w*|earthquake|disaster|victim\w*|injur\w*|wounded|massacre|genocide|famine|child|children|baby|babies|court|trial|guilty|jail\w*|prison\w*|arrest\w*|police|charged|missing|cancer|overdose)\b/i;

export const isSensitive = (title: string) => SENSITIVE.test(title);

const STOP = new Set(
  ("the a an and or of to in on for with at by from as is are was be has have had it its this that after over new says say said will into about " +
    "than more how why what who when where which watch live latest news update updates video here now just get gets got first year years week day " +
    "today could would may might can not but all you your out back up down off our we they their them his her he she i me my us one two three four " +
    "five ten top best big bigger biggest record set sets make makes made take takes took plan plans report reports reportedly amid despite against " +
    "between under during before again still also only even very much many most some any every per via vs versus").split(" "),
);

/**
 * Photo search words from a headline: the longest ordinary words (not names, not numbers, not filler), at most 3.
 * Names are left out because a stock photo of "Taylor Swift" would be someone else.
 */
export function photoQuery(title: string): string {
  const words = title
    .replace(/[‘’'"“”]/g, "")
    .split(/[^A-Za-z-]+/)
    .filter(Boolean);
  const plain = words.filter((w, i) => {
    const lower = w.toLowerCase();
    if (lower.length < 4 || STOP.has(lower)) return false;
    // A capitalised word after the first is probably a name (people, companies, places); so is a first word followed
    // by another capitalised one ("Taylor Swift …").
    if (/^[A-Z]/.test(w) && (i > 0 || /^[A-Z]/.test(words.at(1) ?? ""))) return false;
    if (/^[A-Z]{2,}$/.test(w)) return false; // acronyms (NHS, AI…) say little to a photo search
    return true;
  });
  const unique = [...new Set(plain.map((w) => w.toLowerCase()))];
  return unique.sort((a, b) => b.length - a.length).slice(0, 3).join(" ");
}

/** Which of the results to use, so neighbouring stories with the same subject don't all show the same photo. */
export const pickIndex = (id: string, count: number) => (count ? hash(id) % Math.min(count, 5) : -1);
