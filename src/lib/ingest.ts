import "server-only";
import { XMLParser } from "fast-xml-parser";
import { TOPICS } from "./topics";
import { fetchArticle, stripTags } from "./article";
import { newId, readDB, updateDB } from "./store";
import { sourceTier } from "./sources";
import type { Story, TopicId } from "./types";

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
    if (!title || !link) return [];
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

  await enrichTonight();
  return added;
}

/** For tonight's stories, read the article page: main image if the feed had none, and full text for the AI. */
async function enrichTonight() {
  const { stories } = await readDB();
  const todo = tonight(stories).filter((s) => !s.articleText || !s.image);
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

/**
 * Proper names in the pool (people, places, companies): words that sentence-case headlines capitalise mid-title
 * and never write in lowercase. Title Case headlines are ignored, since they capitalise everything.
 */
export function nameWords(titles: string[]): Set<string> {
  const upper = new Set<string>();
  const lower = new Set<string>();
  for (const t of titles) {
    const ws = rawWords(t);
    if (isTitleCase(ws)) continue;
    ws.slice(1).forEach((w) => (/^[A-Z]/.test(w) ? upper : lower).add(stem(w.toLowerCase())));
  }
  return new Set([...upper].filter((w) => !lower.has(w) && !BROAD.has(w) && w.length > 2 && !STOP.has(w)));
}

/** Same subject: two headlines share 2+ specific names, e.g. "Jensen Huang" or "Strait of Hormuz". */
export function sameSubject(a: Set<string>, b: Set<string>, names: Set<string>): boolean {
  let shared = 0;
  for (const w of a) if (names.has(w) && b.has(w)) shared++;
  return shared >= 2;
}

/**
 * Tonight's list: up to 24 unread stories, alternating topics, most-covered then most reliable then newest, max 2 per outlet,
 * and each story only once, from the most reliable outlet you can read without signing up: other outlets' versions of a picked story, or of one handled in the last 3 days, are left out,
 * and so are further stories on a subject already on the list.
 */
export function tonight(stories: Story[], limit = 24, perOutlet = 2): Story[] {
  const fresh = stories.filter((s) => s.status === "new");
  const words = new Map(stories.map((s) => [s, headlineWords(s.title)]));
  const since = Date.now() - 3 * 864e5;
  const names = nameWords(stories.map((s) => s.title));
  const handled = stories.filter((s) => s.status !== "new" && Date.parse(s.addedAt) > since).map((s) => words.get(s)!);
  // How many other outlets ran the same story: a rough "most talked about" signal.
  const coverage = new Map(
    fresh.map((s) => [s, fresh.filter((o) => o !== s && o.source !== s.source && sameStory(words.get(s)!, words.get(o)!)).length]),
  );
  // Of several versions of a story, keep the most reliable free one (then one with an image).
  const quality = (s: Story) => sourceTier(s.source) * 2 + Number(!!s.image);
  const scored = fresh
    .filter((s) => !handled.some((h) => sameStory(words.get(s)!, h)))
    .sort((a, b) => coverage.get(b)! - coverage.get(a)! || quality(b) - quality(a) || b.publishedAt.localeCompare(a.publishedAt));
  const byTopic = TOPICS.map((t) => scored.filter((s) => s.topic === t.id));
  const perSource = new Map<string, number>();
  const cursor = byTopic.map(() => 0);
  const out: Story[] = [];
  const covered: Set<string>[] = []; // every version of the stories on the list, so a reworded copy can't sneak in later
  const onList = (s: Story) =>
    out.some((o) => sameSubject(words.get(s)!, words.get(o)!, names)) || covered.some((w) => sameStory(words.get(s)!, w));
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
