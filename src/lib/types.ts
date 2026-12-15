export type TopicId = "uk" | "politics" | "world" | "markets" | "ai" | "apps" | "science" | "health" | "sport" | "entertainment" | "music";

export type StoryStatus = "new" | "skipped" | "commented" | "posted";

export interface CleanResult {
  cleaned: string;
  changes: string[];
  secondOpinion: string | null;
  flags: string[];
  supportingFacts: string[];
}

export interface Drafts {
  x: string;
  siteHeadline: string;
  siteBody: string;
}

export interface Story {
  id: string;
  url: string;
  title: string;
  source: string;
  topic: TopicId;
  summary: string;
  image?: string;
  publishedAt: string;
  addedAt: string;
  status: StoryStatus;
  /** Came from a UK news feed (BBC UK, Sky News UK, Guardian UK…); ranked higher on tonight's list. */
  uk?: boolean;
  articleText?: string;
  /** Stock photo for the public card (null = looked, none suitable: the topic artwork is used). */
  photo?: import("./pictures").StockPhoto | null;
  comment?: string;
  clean?: CleanResult;
  drafts?: Drafts;
  quoteUrl?: string;
}

export type Platform = "x" | "site" | "facebook" | "instagram";

export interface Post {
  id: string;
  storyId: string;
  platform: Platform;
  text: string;
  headline?: string;
  /** Website posts: fixed readable address (/takes/<slug>), set at publish time. */
  slug?: string;
  comment: string;
  externalId?: string;
  externalUrl?: string;
  postedAt: string;
  editedAt?: string;
  /** Website post goes live at this time (ISO). Missing or past = live. */
  publishAt?: string;
  /** X post to share via the X app once the post is live (free path needs Sam's tap). */
  xShare?: { text: string; done?: boolean };
  /** For x/facebook/instagram records: the website post this was shared from. */
  sharedFrom?: string;
}

export interface VoiceExample {
  comment: string;
  platform: Platform;
  final: string;
  savedAt: string;
}

export interface XAuth {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  username?: string;
}

export interface MetaAuth {
  userToken: string;
  userTokenExpiresAt?: number;
  pageId: string;
  pageName: string;
  pageToken: string;
  igUserId?: string;
  igUsername?: string;
  connectedAt: string;
}

export interface DB {
  stories: Story[];
  posts: Post[];
  voice: VoiceExample[];
  x?: XAuth;
  meta?: MetaAuth;
  lastIngestAt?: string;
}
