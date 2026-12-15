/**
 * Pictures for story cards without using publishers' photos (see rights.ts): a freely licensed picture of the
 * story's subject (Wikipedia, lib/wikimedia.ts), else a free photo matching the headline's words (Openverse,
 * lib/openverse.ts), else our own topic artwork (components/feed/TopicArt.tsx). Pure, unit tested.
 */

export interface StockPhoto {
  src: string;
  /** Photographer's or author's name and page (credited on the card). */
  by: string;
  byUrl: string;
  /** The photo's page (where its licence is shown). */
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

// ---------- Real pictures of what the story is about (Wikipedia / Wikimedia Commons) ----------

/** Where a card picture comes from and how to credit it. */
export interface CardPhoto extends StockPhoto {
  from: "openverse" | "wikimedia";
  /** Licence as Wikimedia states it ("Public domain", "CC BY-SA 4.0"…). */
  license?: string;
  /** Logos and other drawings are shown whole on a plain background, not cropped. */
  fit?: "contain";
  /** Portraits are cropped from the top so faces stay in view. */
  focus?: "top";
}

/** Brands and parties whose plain name is also an everyday word or place on Wikipedia. */
export const ALIASES: Record<string, string> = {
  apple: "Apple Inc.",
  amazon: "Amazon (company)",
  meta: "Meta Platforms",
  tesla: "Tesla, Inc.",
  nvidia: "Nvidia",
  openai: "OpenAI",
  anthropic: "Anthropic",
  labour: "Labour Party (UK)",
  tories: "Conservative Party (UK)",
  conservatives: "Conservative Party (UK)",
  reform: "Reform UK",
  "lib dems": "Liberal Democrats (UK)",
  snp: "Scottish National Party",
  nhs: "National Health Service",
  "bank of england": "Bank of England",
  fed: "Federal Reserve",
  "white house": "White House",
  spotify: "Spotify",
  netflix: "Netflix",
  uber: "Uber",
  nato: "NATO",
  un: "United Nations",
  eu: "European Union",
};

const NOT_ENTITIES = new Set(
  "monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december christmas easter sign watch live breaking exclusive update new why how what".split(" "),
);
const JOINERS = new Set(["of", "for", "the", "de", "&"]); // not "and": "Labour and Reform" is two names

/**
 * Named subjects in a headline worth looking up (people, teams, companies, places), longest first, at most 3.
 * The headline's first word only counts when it's clearly a name: part of a longer name ("Red Bull …") or written
 * with a capital in the middle of the summary too (so "Ending …" or "Apple …" in a sentence-case headline is judged
 * by how the article itself writes it).
 */
export function entityCandidates(title: string, summary = ""): string[] {
  const words = title.replace(/[‘’“”"]/g, "'").split(/\s+/).map((w) => w.replace(/^[^\w&]+|[^\w&.]+$/g, "").replace(/'s$/, ""));
  const runs: { text: string; start: number }[] = [];
  let cur: string[] = [];
  let start = 0;
  const flush = () => {
    while (cur.length && JOINERS.has(cur.at(-1)!.toLowerCase())) cur.pop();
    if (cur.length) runs.push({ text: cur.join(" "), start });
    cur = [];
  };
  words.forEach((w, i) => {
    const cap = /^[A-Z0-9][\w&.-]*$/.test(w) && /[A-Za-z]/.test(w);
    if (cap) {
      if (!cur.length) start = i;
      cur.push(w);
    } else if (cur.length && JOINERS.has(w.toLowerCase())) cur.push(w);
    else flush();
  });
  flush();
  const inSummary = (name: string) => new RegExp(`[^.!?]\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(summary);
  return [
    ...new Set(
      runs
        .filter((r) => {
          if (NOT_ENTITIES.has(r.text.toLowerCase())) return false;
          if (r.text.length < 2) return false;
          if (r.start === 0 && !r.text.includes(" ") && !ALIASES[r.text.toLowerCase()] && !inSummary(r.text)) return false;
          return true;
        })
        .sort((a, b) => b.text.split(" ").length - a.text.split(" ").length || a.start - b.start)
        .map((r) => ALIASES[r.text.toLowerCase()] ?? r.text),
    ),
  ].slice(0, 3);
}

/** Only images anyone may reuse with credit (Wikimedia's free licences). */
export const freeLicense = (l?: string) => !!l && /^(public domain|pd(-[\w-]+)?|cc0( 1\.0)?|cc[ -]by(-sa)?([ -][\d.]+)?)$/i.test(l.trim());

/** Wikimedia's "Artist" field is HTML: plain text, short. */
export const cleanArtist = (html?: string) =>
  (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^Original:\s*/i, "")
    .slice(0, 60);

const SPORT = /\b(football\w*|soccer|club|team|player|cricketer|cricket|rugby|athlete|racing|racer|driver|sport|league|basketball|baseball|hockey|tennis|golf|golfer|boxer|boxing|coach|manager|olympic|swimmer|cyclist|jockey|darts|snooker|formula|nfl|nba|stadium|tournament)/i;
const NOT_A_SUBJECT = /\b(species|genus|family of|bird|birds|plant|plants|animal|mammal|fish|insect|fruit|vegetable|part of|term|concept|word|letter|unit of|given name|surname|disambiguation)\b/i;

/** Whether a Wikipedia article (by its short description) is plausibly what a story in this topic is about. */
export function plausibleSubject(description: string | undefined, topic: string, multiWord: boolean): boolean {
  const d = description ?? "";
  if (NOT_A_SUBJECT.test(d)) return false;
  if (topic === "sport" && !multiWord) return SPORT.test(d);
  return true;
}

/** A keyword photo only counts as related when its own title mentions every search word (first 5 letters). */
export function titleMatches(photoTitle: string, query: string): boolean {
  const t = photoTitle.toLowerCase();
  return query
    .split(" ")
    .filter(Boolean)
    .every((w) => t.includes(w.slice(0, 5)));
}
