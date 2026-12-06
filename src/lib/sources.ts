/**
 * How much to trust an outlet's version of a story, and whether Sam can read it without signing up.
 * When several outlets run the same story, tonight's list keeps the highest tier.
 *   3: reliable and free (public broadcasters, major newsrooms without a paywall)
 *   2: free specialist outlets
 *   1: unknown, or paywalled for some articles
 *   0: paywall or sign-up wall (only shown when nobody else has the story)
 */
const TIERS: Record<string, 0 | 2 | 3> = {
  "BBC News": 3,
  NPR: 3,
  "The Guardian": 3,
  DW: 3,
  "France 24": 3,
  "Sky News": 3,
  Euronews: 3,
  "Al Jazeera": 3,
  NASA: 3,
  Reuters: 3,
  "AP News": 3,

  CNBC: 2,
  "Ars Technica": 2,
  TechCrunch: 2,
  Engadget: 2,
  CoinDesk: 2,
  Decrypt: 2,
  "9to5Mac": 2,
  MacRumors: 2,
  AppleInsider: 2,
  "Six Colors": 2,
  "9to5Google": 2,
  "Android Police": 2,
  "Phys.org": 2,
  ScienceDaily: 2,
  "Space.com": 2,
  Billboard: 2,
  Pitchfork: 2,
  NME: 2,
  "Rolling Stone": 2,
  "Digital Music News": 2,
  "Music Business Worldwide": 2,
  MusicRadar: 2,
  "The Register": 2,
  "City A.M.": 2,
  TechRadar: 2,
  "Sky Sports": 2,
  "Politico Europe": 2,
  ESPN: 2,
  Deadline: 2,
  Variety: 2,

  "The New York Times": 0,
  Wired: 0,
  "MIT Technology Review": 0,
  "New Scientist": 0,
  MarketWatch: 0,
  "Insurance Times": 0,
  "The Wall Street Journal": 0,
  "Financial Times": 0,
  Bloomberg: 0,
  "The Economist": 0,
  "The Telegraph": 0,
  "The Times": 0,
};

/** 0–3, higher is better; outlets not listed (and partly paywalled ones like The Verge or Music Ally) get 1. */
export function sourceTier(source: string): number {
  return TIERS[source] ?? 1;
}

/** UK-based outlets: preferred when several free outlets of the same tier run a story. */
const UK_OUTLETS = new Set(["BBC News", "The Guardian", "Sky News", "Sky Sports", "City A.M.", "The Register", "TechRadar", "NME", "MusicRadar", "Music Ally", "Music Business Worldwide"]);
export const isUKOutlet = (source: string) => UK_OUTLETS.has(source);
