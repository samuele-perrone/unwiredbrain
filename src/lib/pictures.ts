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
    "between under during before again still also only even very much many most some any every per via vs versus " +
    "announce announces announced becomes become became declared declare rejects reject really coming comes come useful " +
    "assist grateful leave leaves leaving returns return signs sign lead leads shares share opened opens tells tell found " +
    "finds begin begins began faith executive sources source notion losing better fighting everything know secret project " +
    "classic rare perform performs performance agrees agree answer questions confirms confirm reveals reveal launches launch " +
    "gets getting giving give gives wants want need needs using use used help helps think says thing things people").split(" "),
);

/**
 * Photo search words from a headline: the longest ordinary words (not names, not numbers, not filler), at most 3.
 * Names are left out because a stock photo of "Taylor Swift" would be someone else.
 */
export function photoQuery(title: string, summary = ""): string {
  // A Title Case headline hides which words are names: search with the summary's first sentence instead.
  const text = isTitleCase(title) && summary ? (summary.split(/(?<=[.!?])\s/)[0] ?? summary) : title;
  const words = text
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
  trump: "Donald Trump",
  starmer: "Keir Starmer",
  putin: "Vladimir Putin",
  zelensky: "Volodymyr Zelenskyy",
  zelenskyy: "Volodymyr Zelenskyy",
  musk: "Elon Musk",
  biden: "Joe Biden",
  farage: "Nigel Farage",
  "no 10": "10 Downing Street",
};

const NOT_ENTITIES = new Set(
  "monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december christmas easter sign watch live breaking exclusive update new why how what".split(" "),
);
const JOINERS = new Set(["of", "the", "de", "&"]); // not "and"/"for": "Labour and Reform", "Saracens for Lyon" are two names

/** Title Case headlines ("Billy Joel Returns To The Stage") capitalise every word, so capitals say nothing about names. */
export function isTitleCase(title: string): boolean {
  // Small words that Title Case styles leave lowercase ("to", "for", "of") don't count either way.
  const minor = new Set("a an and as at but by for in of on or the to vs via".split(" "));
  const ws = title.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !minor.has(w.toLowerCase()));
  return ws.length >= 4 && ws.filter((w) => /^[A-Z]/.test(w)).length / ws.length >= 0.8;
}

interface Run {
  text: string;
  start: number;
  /** Starts a sentence, where every word has a capital anyway. */
  sentenceStart: boolean;
}

/** Runs of capitalised words ("Bank of England", "Joe Root") in a piece of text. */
function capitalRuns(text: string): Run[] {
  const tokens = text.replace(/[‘’“”"]/g, "'").split(/\s+/).filter(Boolean);
  const runs: Run[] = [];
  let cur: string[] = [];
  let start = 0;
  let sentenceStart = false;
  const flush = () => {
    while (cur.length && JOINERS.has(cur.at(-1)!.toLowerCase())) cur.pop();
    if (cur.length) runs.push({ text: cur.join(" "), start, sentenceStart });
    cur = [];
  };
  tokens.forEach((raw, i) => {
    const w = raw.replace(/^[^\w&]+|[^\w&.]+$/g, "").replace(/\.$/, "").replace(/'s$/, "");
    const atSentenceStart = i === 0 || /[.!?:]['")\]]*$/.test(tokens[i - 1]);
    const cap = /^[A-Z0-9][\w&.-]*$/.test(w) && /[A-Za-z]/.test(w);
    if (cap) {
      if (!cur.length) {
        start = i;
        sentenceStart = atSentenceStart;
      }
      cur.push(w);
    } else if (cur.length && JOINERS.has(w.toLowerCase())) cur.push(w);
    else flush();
    if (/[.!?:,;]['")\]]*$/.test(raw)) flush(); // names don't run across punctuation
  });
  flush();
  return runs;
}

/**
 * Named subjects worth looking up on Wikipedia (people, teams, companies, places), best first, at most 4.
 * The summary names people in full ("Joe Root", "Max Malins"), so names there that share a word with the headline come
 * first; then names in the headline itself (a single word is widened to its full name from the summary). A word that
 * only has a capital because it starts a sentence, or because the headline is in Title Case, doesn't count.
 */
export function entityCandidates(title: string, summary = ""): string[] {
  const titleWords = new Set(title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w)));
  const ok = (r: Run) => !NOT_ENTITIES.has(r.text.toLowerCase()) && r.text.length >= 2;
  const sRuns = capitalRuns(summary).filter((r) => ok(r) && (!r.sentenceStart || r.text.includes(" ") || ALIASES[r.text.toLowerCase()]));
  const related = sRuns.filter((r) => r.text.toLowerCase().split(" ").some((w) => titleWords.has(w)));
  const tRuns = isTitleCase(title)
    ? []
    : capitalRuns(title)
        .filter((r) => ok(r) && (!r.sentenceStart || r.text.includes(" ") || ALIASES[r.text.toLowerCase()] || sRuns.some((x) => x.text.split(" ").includes(r.text))))
        .map((r) => (r.text.includes(" ") ? r : (related.find((x) => x.text.split(" ").includes(r.text)) ?? r)));
  const byLength = (a: Run, b: Run) => b.text.split(" ").length - a.text.split(" ").length;
  const names = [...[...related].sort(byLength), ...[...tRuns].sort(byLength)].map((r) => ALIASES[r.text.toLowerCase()] ?? r.text);
  return [...new Set(names)].slice(0, 4);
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
const NOT_A_SUBJECT = /\b(species|genus|family of|bird|birds|plant|plants|animal|mammal|fish|insect|fruit|vegetable|part of|term|concept|word|letter|unit of|given name|surname|disambiguation|organ|anatomy|century|decade|year|month|calendar)\b/i;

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

/**
 * One of a subject's pictures for a story: starting at a different place for each story, the first one no other
 * story uses. `first` is the story's own choice if all are taken.
 */
export function pickFresh<T extends { src: string }>(photos: T[], id: string, used: Set<string>): { fresh?: T; first?: T } {
  if (!photos.length) return {};
  const start = hash(id) % photos.length;
  const rotated = [...photos.slice(start), ...photos.slice(0, start)];
  return { fresh: rotated.find((p) => !used.has(p.src)), first: rotated[0] };
}
