import type { TopicId } from "./types";

export interface Topic {
  id: TopicId;
  label: string;
  color: string;
  feeds: string[];
}

// Publishers' own RSS/Atom/RDF feeds: real article links and (mostly) images included.
// All tested 2026-12-03. Left out: Yahoo Finance + Hypebot (404), VentureBeat (429), FT (paywalled).
export const TOPICS: Topic[] = [
  {
    id: "markets",
    label: "Markets & crypto",
    color: "var(--t4)",
    feeds: [
      "https://www.coindesk.com/arc/outboundfeeds/rss/",
      "https://feeds.bbci.co.uk/news/business/rss.xml",
      "https://feeds.content.dowjones.io/public/rss/mw_topstories",
      "https://www.cnbc.com/id/100003114/device/rss/rss.html",
      "https://decrypt.co/feed",
    ],
  },
  {
    id: "ai",
    label: "AI & tech",
    color: "var(--t1)",
    feeds: [
      "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
      "https://feeds.arstechnica.com/arstechnica/technology-lab",
      "https://techcrunch.com/category/artificial-intelligence/feed/",
      "https://www.technologyreview.com/feed/",
      "https://www.engadget.com/rss.xml",
      "https://feeds.bbci.co.uk/news/technology/rss.xml",
      "https://www.theguardian.com/technology/rss",
      "https://www.wired.com/feed/category/business/latest/rss",
    ],
  },
  {
    id: "music",
    label: "Music & AI",
    color: "var(--t2)",
    feeds: [
      "https://www.digitalmusicnews.com/feed/",
      "https://www.musicbusinessworldwide.com/feed/",
      "https://musically.com/feed/",
      "https://www.billboard.com/feed/",
      "https://pitchfork.com/feed/feed-news/rss",
      "https://www.rollingstone.com/music/music-news/feed/",
      "https://www.nme.com/news/music/feed",
      "https://www.musicradar.com/feeds/all",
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
    ],
  },
  {
    id: "science",
    label: "Science & space",
    color: "var(--ok)",
    feeds: [
      "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
      "https://www.newscientist.com/feed/home/",
      "https://www.space.com/feeds/all",
      "https://www.nasa.gov/news-release/feed/",
      "https://phys.org/rss-feed/",
      "https://www.sciencedaily.com/rss/top/science.xml",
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
];

export const topicById = (id: TopicId) => TOPICS.find((t) => t.id === id) ?? TOPICS[0];
