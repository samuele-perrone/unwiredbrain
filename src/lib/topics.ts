import type { TopicId } from "./types";

export interface Topic {
  id: TopicId;
  label: string;
  color: string;
  feeds: string[];
}

// Publishers' own RSS/Atom/RDF feeds: real article links and (mostly) images included. Every kind of news, not just
// Sam's favourite subjects: he picks what he wants to write about. All tested 2026-12-03 (UK feeds 2026-12-05, new
// categories 2026-12-06). Left out: Yahoo Finance + Hypebot (404), VentureBeat (429), FT (paywalled),
// The Independent (empty feed).
export const TOPICS: Topic[] = [
  {
    id: "uk",
    label: "UK",
    color: "var(--t5)",
    feeds: [
      "https://feeds.bbci.co.uk/news/uk/rss.xml",
      "https://feeds.skynews.com/feeds/rss/uk.xml",
      "https://www.theguardian.com/uk-news/rss",
    ],
  },
  {
    id: "politics",
    label: "Politics",
    color: "var(--t6)",
    feeds: [
      "https://feeds.bbci.co.uk/news/politics/rss.xml",
      "https://www.theguardian.com/politics/rss",
      "https://feeds.skynews.com/feeds/rss/politics.xml",
      "https://www.politico.eu/feed/",
      "https://feeds.npr.org/1014/rss.xml",
    ],
  },
  {
    id: "world",
    label: "World",
    color: "var(--ink-3)",
    feeds: [
      "https://feeds.bbci.co.uk/news/world/rss.xml",
      "https://www.aljazeera.com/xml/rss/all.xml",
      "https://www.npr.org/rss/rss.php?id=1004",
      "https://rss.dw.com/rdf/rss-en-world",
      "https://www.france24.com/en/rss",
      "https://feeds.skynews.com/feeds/rss/world.xml",
      "https://www.euronews.com/rss?level=theme&name=news",
      "https://rss.nytimes.com/services/xml/rss/nyt/World.xml",
    ],
  },
  {
    id: "markets",
    label: "Business & markets",
    color: "var(--t4)",
    feeds: [
      "https://feeds.bbci.co.uk/news/business/rss.xml",
      "https://www.theguardian.com/uk/business/rss",
      "https://feeds.skynews.com/feeds/rss/business.xml",
      "https://www.cityam.com/feed/",
      "https://www.cnbc.com/id/100003114/device/rss/rss.html",
      "https://feeds.content.dowjones.io/public/rss/mw_topstories",
      "https://www.coindesk.com/arc/outboundfeeds/rss/",
      "https://decrypt.co/feed",
    ],
  },
  {
    id: "ai",
    label: "AI & tech",
    color: "var(--t1)",
    feeds: [
      "https://feeds.bbci.co.uk/news/technology/rss.xml",
      "https://www.theguardian.com/technology/rss",
      "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
      "https://feeds.arstechnica.com/arstechnica/technology-lab",
      "https://techcrunch.com/category/artificial-intelligence/feed/",
      "https://www.technologyreview.com/feed/",
      "https://www.engadget.com/rss.xml",
      "https://www.wired.com/feed/category/business/latest/rss",
      "https://www.theregister.com/headlines.atom",
    ],
  },
  {
    id: "apps",
    label: "Apps & devices",
    color: "var(--t3)",
    feeds: [
      "https://9to5mac.com/feed/",
      "https://www.macrumors.com/macrumors.xml",
      "https://appleinsider.com/rss/news/",
      "https://sixcolors.com/feed/",
      "https://www.theverge.com/rss/apple/index.xml",
      "https://techcrunch.com/category/apps/feed/",
      "https://9to5google.com/feed/",
      "https://www.androidpolice.com/feed/",
      "https://www.techradar.com/feeds.xml",
    ],
  },
  {
    id: "science",
    label: "Science & environment",
    color: "var(--ok)",
    feeds: [
      "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
      "https://www.theguardian.com/environment/rss",
      "https://www.newscientist.com/feed/home/",
      "https://www.space.com/feeds/all",
      "https://www.nasa.gov/news-release/feed/",
      "https://phys.org/rss-feed/",
      "https://www.sciencedaily.com/rss/top/science.xml",
    ],
  },
  {
    id: "health",
    label: "Health",
    color: "var(--t9)",
    feeds: [
      "https://feeds.bbci.co.uk/news/health/rss.xml",
      "https://www.theguardian.com/society/health/rss",
      "https://www.statnews.com/feed/",
      "https://feeds.npr.org/1128/rss.xml",
    ],
  },
  {
    id: "sport",
    label: "Sport",
    color: "var(--t7)",
    feeds: [
      "https://feeds.bbci.co.uk/sport/rss.xml",
      "https://www.theguardian.com/uk/sport/rss",
      "https://www.skysports.com/rss/12040",
      "https://www.espn.com/espn/rss/news",
    ],
  },
  {
    id: "entertainment",
    label: "Film & TV",
    color: "var(--t8)",
    feeds: [
      "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml",
      "https://www.theguardian.com/uk/film/rss",
      "https://www.theguardian.com/uk/tv-and-radio/rss",
      "https://feeds.skynews.com/feeds/rss/entertainment.xml",
      "https://deadline.com/feed/",
      "https://variety.com/feed/",
    ],
  },
  {
    id: "music",
    label: "Music",
    color: "var(--t2)",
    feeds: [
      "https://www.nme.com/news/music/feed",
      "https://www.theguardian.com/music/rss",
      "https://www.musicradar.com/feeds/all",
      "https://www.billboard.com/feed/",
      "https://pitchfork.com/feed/feed-news/rss",
      "https://www.rollingstone.com/music/music-news/feed/",
      "https://www.digitalmusicnews.com/feed/",
      "https://www.musicbusinessworldwide.com/feed/",
      "https://musically.com/feed/",
    ],
  },
];

/** Feeds that only carry UK news: their stories are marked `uk` and ranked higher (Sam is in the UK). */
export const UK_FEEDS = new Set([
  "https://feeds.bbci.co.uk/news/uk/rss.xml",
  "https://feeds.skynews.com/feeds/rss/uk.xml",
  "https://www.theguardian.com/uk-news/rss",
  "https://feeds.bbci.co.uk/news/politics/rss.xml",
  "https://www.theguardian.com/politics/rss",
  "https://feeds.skynews.com/feeds/rss/politics.xml",
  "https://www.theguardian.com/uk/business/rss",
  "https://feeds.bbci.co.uk/news/health/rss.xml",
  "https://feeds.bbci.co.uk/sport/rss.xml",
  "https://www.skysports.com/rss/12040",
  "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml",
]);

export const topicById = (id: TopicId) => TOPICS.find((t) => t.id === id) ?? TOPICS.find((t) => t.id === "world")!;
