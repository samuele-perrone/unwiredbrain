import "server-only";
import { XMLParser } from "fast-xml-parser";
import { TOPICS, UK_FEEDS } from "./topics";
import { fetchArticle, stripTags } from "./article";
import { newId, readDB, updateDB } from "./store";
import { isUKOutlet, sourceTier } from "./sources";
import type { Post, Story, TopicId } from "./types";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
const UA = "Mozilla/5.0 (compatible; UnwiredBrain/0.1; personal news reader)";

// Clean outlet names by domain (feed titles are often long or vague, e.g. "AI News & Artificial Intelligence").
const OUTLETS: Record<string, string> = {
  "coindesk.com": "CoinDesk",
  "bbc.co.uk": "BBC News",
  "bbci.co.uk": "BBC News",
  "bbc.com": "BBC News",
  "theverge.com": "The Verge",
  "arstechnica.com": "Ars Technica",
  "techcrunch.com": "TechCrunch",
  "digitalmusicnews.com": "Digital Music News",
  "musicbusinessworldwide.com": "Music Business Worldwide",
  "musicradar.com": "MusicRadar",
  "9to5mac.com": "9to5Mac",
  "macrumors.com": "MacRumors",
  "appleinsider.com": "AppleInsider",
  "aljazeera.com": "Al Jazeera",
  "finance.yahoo.com": "Yahoo Finance",
  "marketwatch.com": "MarketWatch",
  "dowjones.io": "MarketWatch",
  "cnbc.com": "CNBC",
  "decrypt.co": "Decrypt",
  "technologyreview.com": "MIT Technology Review",
  "engadget.com": "Engadget",
  "theguardian.com": "The Guardian",
  "wired.com": "Wired",
  "musically.com": "Music Ally",
  "billboard.com": "Billboard",
  "pitchfork.com": "Pitchfork",
  "rollingstone.com": "Rolling Stone",
  "nme.com": "NME",
  "sixcolors.com": "Six Colors",
  "9to5google.com": "9to5Google",
  "androidpolice.com": "Android Police",
  "newscientist.com": "New Scientist",
  "space.com": "Space.com",
  "nasa.gov": "NASA",
  "phys.org": "Phys.org",
  "sciencedaily.com": "ScienceDaily",
  "npr.org": "NPR",
  "dw.com": "DW",
  "france24.com": "France 24",
  "skynews.com": "Sky News",
  "theregister.com": "The Register",
  "cityam.com": "City A.M.",
  "techradar.com": "TechRadar",
  "skysports.com": "Sky Sports",
  "politico.eu": "Politico Europe",
  "statnews.com": "STAT",
  "espn.com": "ESPN",
  "deadline.com": "Deadline",
  "variety.com": "Variety",
  "euronews.com": "Euronews",
  "nytimes.com": "The New York Times",
};
export function outletName(url: string, fallback = ""): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    const key = Object.keys(OUTLETS).find((d) => host === d || host.endsWith("." + d));
    return key ? OUTLETS[key] : fallback || host;
  } catch {
    return fallback;
  }
}

type Node = Record<string, unknown> & { "#text"?: string; "@_url"?: string; "@_href"?: string; "@_rel"?: string; "@_type"?: string };
const text = (v: unknown): string => (typeof v === "string" ? v : typeof v === "object" && v ? String((v as Node)["#text"] ?? "") : "");
const list = <T,>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

function imageOf(it: Record<string, unknown>): string | undefined {
  const media = list(it["media:content"] as Node | Node[])
    .concat(list(it["media:thumbnail"] as Node | Node[]))
    .concat(list((it["media:group"] as Record<string, Node | Node[]> | undefined)?.["media:content"]));
  const m = media.filter((x) => x?.["@_url"] && !/video|audio/.test(String(x["@_type"] ?? ""))).pop();
  if (m?.["@_url"]) return m["@_url"];
  const enc = list(it.enclosure as Node | Node[]).find((e) => e?.["@_url"] && /image/.test(String(e["@_type"] ?? "image")));
  if (enc?.["@_url"]) return enc["@_url"];
  const html = text(it["content:encoded"]) || text(it.content) || text(it.description) || text(it.summary);
  return html.match(/<img[^>]+src=["']([^"']+)/i)?.[1];
}

function linkOf(it: Record<string, unknown>): string | undefined {
  if (typeof it.link === "string") return it.link;
  const links = list(it.link as Node | Node[]);
  return (links.find((l) => !l["@_rel"] || l["@_rel"] === "alternate") ?? links[0])?.["@_href"];
}

// Service pieces, not news: TV/streaming guides.
const NOT_NEWS = /\bhow to watch\b|\blive streams?\b|\bfree streams?\b/i;
export const isNews = (title: string) => !NOT_NEWS.test(title);

async function readFeed(url: string, topic: TopicId): Promise<Story[]> {
  const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`${res.status}`);
  const xml = parser.parse(await res.text());
  const rdf = xml?.["rdf:RDF"];
  const channel = xml?.rss?.channel ?? xml?.feed ?? (rdf ? { ...rdf.channel, item: rdf.item } : undefined);
  const source = outletName(url, stripTags(text(channel?.title)).split(/ [-|–:] /)[0].trim());
  const items = list(channel?.item ?? channel?.entry) as Record<string, unknown>[];
  const now = new Date().toISOString();
  return items.slice(0, 10).flatMap((it) => {
    const title = stripTags(text(it.title));
    const link = linkOf(it);
    if (!title || !link || !isNews(title)) return [];
    const date = text(it.pubDate) || text(it.published) || text(it.updated) || text(it["dc:date"]);
    const summary = stripTags(text(it.description) || text(it.summary) || "").slice(0, 300);
    return [{
      id: newId(),
      url: link,
      title,
      source,
      topic,
      summary,
      image: imageOf(it),
      publishedAt: date && !isNaN(Date.parse(date)) ? new Date(date).toISOString() : now,
      addedAt: now,
      status: "new" as const,
      ...(UK_FEEDS.has(url) ? { uk: true } : {}),
    }];
  });
}

export async function ingest(): Promise<number> {
  const jobs = TOPICS.flatMap((t) => t.feeds.map((f) => readFeed(f, t.id).catch((e) => (console.error(`[ingest] ${f} failed`, e), [] as Story[]))));
  const found = (await Promise.all(jobs)).flat();

  const added = await updateDB((db) => {
    // Old Google News items have no real link or image; drop the untouched ones.
    db.stories = db.stories.filter((s) => s.status !== "new" || !s.url.includes("news.google.com"));
    for (const s of db.stories) if (!s.url.includes("news.google.com")) s.source = outletName(s.url, s.source);
    const seenUrl = new Set(db.stories.map((s) => s.url));
    const seenTitle = new Set(db.stories.map((s) => s.title.toLowerCase()));
    let n = 0;
    for (const s of found) {
      const t = s.title.toLowerCase();
      if (seenUrl.has(s.url) || seenTitle.has(t)) continue;
      seenUrl.add(s.url);
      seenTitle.add(t);
      db.stories.push(s);
      n++;
    }
    const cutoff = Date.now() - 2 * 864e5;
    db.stories = db.stories.filter((s) => s.status !== "new" || new Date(s.publishedAt).getTime() > cutoff);
    db.lastIngestAt = new Date().toISOString();
    return n;
  });

  await enrichLatest();
  await addPhotos().catch((e) => console.error("[ingest] photos failed", e));
  return added;
}

/**
 * Card pictures for the public feed, for the newest feed stories not looked up yet (at most `limit` a run, 150 by default):
 * a freely licensed picture of the story's subject from Wikipedia (lib/wikimedia.ts), else a free Creative Commons
 * photo matching the headline's words (lib/openverse.ts). `photo: null` = looked, nothing suitable: the topic artwork shows.
 */
export async function addPhotos(limit = 150) {
  const { findStockPhoto } = await import("./openverse");
  const { findRealPhoto, newPictureContext } = await import("./wikimedia");
  const { clusterStories } = await import("./feed");
  const { stories } = await readDB();
  const listed = new Set(clusterStories(stories).map((i) => i.id));
  const todo = stories.filter((s) => listed.has(s.id) && s.photo === undefined).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limit);
  const found: { id: string; photo: Story["photo"] }[] = [];
  // Pictures other stories already show, so each new story gets a different one where possible.
  const ctx = newPictureContext(stories.flatMap((s) => (s.photo ? [s.photo.src] : [])));
  for (let i = 0; i < todo.length; i += 4) {
    const batch = await Promise.allSettled(
      todo.slice(i, i + 4).map(async (s) => ({ id: s.id, photo: (await findRealPhoto(s.id, s.title, s.summary, s.topic, ctx)) ?? (await findStockPhoto(s.id, s.title, s.summary)) })),
    );
    for (const r of batch) if (r.status === "fulfilled") found.push(r.value);
    if (batch.some((r) => r.status === "rejected" && /rate limit/.test(String(r.reason)))) break;
  }
  if (!found.length) return;
  await updateDB((db) => {
    for (const f of found) {
      const s = db.stories.find((x) => x.id === f.id);
      if (s) s.photo = f.photo;
    }
  });
  console.log(`[ingest] pictures: ${found.filter((f) => f.photo?.from === "wikimedia").length} Wikimedia, ${found.filter((f) => f.photo?.from === "openverse").length} Openverse, ${found.filter((f) => !f.photo).length} artwork`);
  return found;
}

/** For the stories on the list, read the article page: main image if the feed had none, and full text for the AI. */
async function enrichLatest() {
  const { stories, posts } = await readDB();
  const todo = latest(stories, { posts }).filter((s) => !s.articleText || !s.image);
  const results: { id: string; image?: string; text?: string; summary?: string }[] = [];
  for (let i = 0; i < todo.length; i += 5) {
    const batch = await Promise.all(
      todo.slice(i, i + 5).map(async (s) => {
        try {
          const a = await fetchArticle(s.url);
          return { id: s.id, image: a.image, text: a.text, summary: a.description };
        } catch {
          return { id: s.id };
        }
      }),
    );
    results.push(...batch);
  }
  await updateDB((db) => {
    for (const r of results) {
      const s = db.stories.find((x) => x.id === r.id);
      if (!s) continue;
      s.image ??= r.image;
      if (r.text && r.text.length > 200) s.articleText = r.text;
      if (!s.summary && r.summary) s.summary = r.summary;
    }
  });
}

// Words that say nothing about which story a headline is about.
const STOP = new Set(
  ("the a an and or of to in on for with at by from as is are was be has have had it its this that after over new says say said will into about " +
    "than more how why what who watch live latest news update updates video here now just get gets got first year years week day daily today " +
    "announce announces announced tour album single song songs release releases stream ranked deal deals off biggest stories report reports " +
    "reportedly could would may might can not but all you your out back everything know").split(" "),
);
// Words outlets swap for one another ("Bitcoin crashes" / "Bitcoin plunges").
const SAME: Record<string, string> = Object.fromEntries([
  ..."crash crashe plunge sink sank tumble slump dive drop fall dip slide".split(" ").map((w) => [w, "fall"]),
  ..."soar surge jump rally climb rise spike".split(" ").map((w) => [w, "rise"]),
  ..."name appoint pick".split(" ").map((w) => [w, "name"]),
  ..."kill die dead".split(" ").map((w) => [w, "kill"]),
]);
const stem = (w: string) => {
  const s = w.length > 4 && w.endsWith("ies") ? w.slice(0, -3) + "y" : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
  return SAME[s] ?? s;
};

/** The words that identify a story: lowercase, no possessives, entities, years or filler, light plural stemming. */
export function headlineWords(title: string): Set<string> {
  const t = title.toLowerCase().replace(/&#?[0-9a-z]+;/g, " ").replace(/[’']s\b/g, "").replace(/[^a-z0-9 ]/g, " ");
  return new Set(t.split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w) && !/^20\d\d$/.test(w)).map(stem));
}

/** Two headlines are the same story when they share 3+ telling words, covering at least half of the shorter one. */
export function sameStory(a: Set<string>, b: Set<string>): boolean {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared >= 3 && shared / Math.min(a.size, b.size) >= 0.5;
}

// Names too broad to say two headlines are about the same story.
const BROAD = new Set(
  ("trump us usa uk eu un ceo president senate congress white house china chinese russia russian ukraine israel gaza europe european " +
    "america american apple google iphone android samsung galaxy amazon microsoft meta openai music bitcoin crypto").split(" "),
);
const rawWords = (title: string) => title.replace(/&#?[0-9a-z]+;/gi, " ").replace(/[’']s\b/g, "").match(/[A-Za-z][A-Za-z0-9-]*/g) ?? [];
const isTitleCase = (ws: string[]) => ws.length > 3 && ws.filter((w) => /^[A-Z]/.test(w)).length / ws.length > 0.6;

// Two-word names that cover many unrelated stories.
const BROAD_PAIRS = new Set(
  ["prime minister", "premier league", "champions league", "europa league", "world cup", "supreme court", "high court", "white house",
    "home office", "foreign office", "new york", "los angeles", "united state", "united kingdom", "north korea", "south korea", "hong kong",
    "middle east", "black friday", "formula one", "grand prix", "social media", "north america", "south africa", "new zealand"],
);
const pairsOf = (title: string) => {
  const ws = rawWords(title);
  return ws.slice(1).map((w, i) => [ws[i], w] as const);
};
const pairKey = (a: string, b: string) => `${stem(a.toLowerCase())} ${stem(b.toLowerCase())}`;

/**
 * Proper names in the pool (people, places, companies, clubs): words that sentence-case headlines capitalise mid-title
 * and never write in lowercase, plus two-word names that are always capitalised together ("Manchester City", where
 * "city" alone is an ordinary word). Title Case headlines are ignored, since they capitalise everything.
 */
export function nameWords(titles: string[]): Set<string> {
  const upper = new Set<string>();
  const lower = new Set<string>();
  const pairs = new Set<string>();
  for (const t of titles) {
    const ws = rawWords(t);
    if (isTitleCase(ws)) continue;
    ws.slice(1).forEach((w) => (/^[A-Z]/.test(w) ? upper : lower).add(stem(w.toLowerCase())));
    for (const [a, b] of pairsOf(t)) if (/^[A-Z]/.test(a) && /^[A-Z]/.test(b)) pairs.add(pairKey(a, b));
  }
  const ok = (w: string) => !BROAD.has(w) && w.length > 2 && !STOP.has(w);
  const single = [...upper].filter((w) => !lower.has(w) && ok(w));
  const double = [...pairs].filter((p) => {
    const [a, b] = p.split(" ");
    return ok(a) && ok(b) && !BROAD_PAIRS.has(p) && (single.includes(a) || single.includes(b));
  });
  return new Set([...single, ...double]);
}

/** The names a headline mentions, from the pool's `nameWords`: single words and two-word names. */
export function subjectsOf(title: string, names: Set<string>): Set<string> {
  const out = new Set([...headlineWords(title)].filter((w) => names.has(w)));
  for (const [a, b] of pairsOf(title)) if (names.has(pairKey(a, b))) out.add(pairKey(a, b));
  return out;
}

/** Same subject: two headlines share a two-word name ("Manchester City") or 2+ names ("Jensen" + "Huang"). */
export function sameSubject(a: Set<string>, b: Set<string>): boolean {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared += w.includes(" ") ? 2 : 1;
  return shared >= 2;
}

/** Same story told differently: a shared name plus another shared word ("Verstappen wins…" / "Verstappen… win"). */
export function nameAndWord(wa: Set<string>, wb: Set<string>, sa: Set<string>, sb: Set<string>): boolean {
  if (![...sa].some((n) => !n.includes(" ") && sb.has(n))) return false;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared >= 2;
}

// Headlines about the UK: places, institutions, politics, money. Case-sensitive so "uk" inside words or "Brit" in "Britney" don't count.
const UK_WORDS =
  /\b(UK|U\.K\.|Britain|British|Brits?|England|Scotland|Scottish|Wales|Welsh|Northern Ireland|London|Londoners?|Manchester|Birmingham|Liverpool|Glasgow|Edinburgh|Cardiff|Belfast|Leeds|Bristol|Sheffield|Newcastle|Westminster|Downing Street|Whitehall|House of Commons|Labour|Tory|Tories|Starmer|Burnham|Farage|Badenoch|NHS|Bank of England|FTSE|Ofcom|Ofgem|Ofsted|HMRC|Met Police|Scotland Yard|BBC|ITV|Premier League|King Charles|Buckingham Palace|sterling)\b/;

/** A UK story: from a UK news feed, or a headline about the UK. */
export function isUKStory(s: Pick<Story, "title" | "uk">): boolean {
  return !!s.uk || UK_WORDS.test(s.title);
}

/** How far up the list a UK story moves: as if 6 more outlets had covered it (only the biggest world stories beat it). */
export const UK_BOOST = 6;

export interface LatestOptions {
  /** Only this category (the list's filter chips). */
  topic?: TopicId;
  /** How many stories (default 40 for everything, 30 for one category). */
  limit?: number;
  /** Max stories per outlet (default 2 for everything, 4 for one category). */
  perOutlet?: number;
  /** Website posts: a story posted in the last 3 days hides other outlets' versions of it. */
  posts?: Post[];
}

/**
 * The list Sam picks from: unread stories, alternating categories, UK stories first (UK_BOOST) then most-covered,
 * most reliable, newest; max per outlet; stories from the last 36 hours when there are enough. Each story only once,
 * from the most reliable outlet you can read without signing up: other outlets' versions of a picked story, or of one
 * posted or handled in the last 3 days, are left out, and so are further stories on a subject already on the list.
 */
export function latest(stories: Story[], opts: LatestOptions = {}): Story[] {
  const limit = opts.limit ?? (opts.topic ? 30 : 40);
  const perOutlet = opts.perOutlet ?? (opts.topic ? 4 : 2);
  const unread = stories.filter((s) => s.status === "new");
  const recent = unread.filter((s) => Date.parse(s.publishedAt) > Date.now() - 36 * 3600e3);
  const fresh = recent.length >= limit ? recent : unread;
  const words = new Map(stories.map((s) => [s, headlineWords(s.title)]));
  const since = Date.now() - 3 * 864e5;
  const names = nameWords(stories.map((s) => s.title));
  const subjects = new Map(stories.map((s) => [s, subjectsOf(s.title, names)]));
  const postedRecently = new Set((opts.posts ?? []).filter((p) => Date.parse(p.publishAt ?? p.postedAt) > since).map((p) => p.storyId));
  const handled = stories
    .filter((s) => s.status !== "new" && (Date.parse(s.addedAt) > since || postedRecently.has(s.id)))
    .map((s) => words.get(s)!);
  // How many other outlets ran the same story: a rough "most talked about" signal.
  const coverage = new Map(
    fresh.map((s) => [s, fresh.filter((o) => o !== s && o.source !== s.source && sameStory(words.get(s)!, words.get(o)!)).length]),
  );
  // Of several versions of a story, keep the most reliable free one (then one with an image).
  // UK outlets win ties between outlets of the same tier.
  const quality = (s: Story) => sourceTier(s.source) * 4 + Number(isUKOutlet(s.source)) * 2 + Number(!!s.image);
  const rank = (s: Story) => coverage.get(s)! + (isUKStory(s) ? UK_BOOST : 0);
  const scored = fresh
    .filter((s) => !handled.some((h) => sameStory(words.get(s)!, h)))
    .sort((a, b) => rank(b) - rank(a) || quality(b) - quality(a) || b.publishedAt.localeCompare(a.publishedAt));
  const byTopic = TOPICS.filter((t) => !opts.topic || t.id === opts.topic).map((t) => scored.filter((s) => s.topic === t.id));
  const perSource = new Map<string, number>();
  const cursor = byTopic.map(() => 0);
  const out: Story[] = [];
  const covered: Set<string>[] = []; // every version of the stories on the list, so a reworded copy can't sneak in later
  const onList = (s: Story) =>
    out.some((o) => sameSubject(subjects.get(s)!, subjects.get(o)!) || nameAndWord(words.get(s)!, words.get(o)!, subjects.get(s)!, subjects.get(o)!)) ||
    covered.some((w) => sameStory(words.get(s)!, w));
  let progressed = true;
  while (out.length < limit && progressed) {
    progressed = false;
    byTopic.forEach((list, ti) => {
      if (out.length >= limit) return;
      // next story in this topic that isn't on the list yet, in its best version from an outlet that hasn't hit its cap
      while (cursor[ti] < list.length) {
        const s = list[cursor[ti]++];
        if (onList(s)) continue;
        const versions = [s, ...scored.filter((o) => o !== s && sameStory(words.get(s)!, words.get(o)!))]
          .sort((a, b) => quality(b) - quality(a) || b.publishedAt.localeCompare(a.publishedAt));
        const pick = versions.find((v) => (perSource.get(v.source) ?? 0) < perOutlet && !onList(v));
        if (!pick) continue;
        perSource.set(pick.source, (perSource.get(pick.source) ?? 0) + 1);
        out.push(pick);
        covered.push(...versions.map((v) => words.get(v)!));
        progressed = true;
        break;
      }
    });
  }
  return out;
}

/** Stories handled (skipped, commented or posted) that were added in the last 24 hours. */
export function doneToday(stories: Story[]): number {
  const since = Date.now() - 864e5;
  return stories.filter((s) => s.status !== "new" && new Date(s.addedAt).getTime() > since).length;
}
