/**
 * The Unwired Brain newsletter runs on Substack. The site only links to it: a signup box (opens Substack's subscribe
 * page, which handles confirmation and unsubscribes) and, in the studio, a ready-made weekly issue to paste into
 * Substack's editor. Everything stays hidden until NEXT_PUBLIC_SUBSTACK_URL is set, e.g. "https://unwiredbrain.substack.com".
 */
import type { Post, Story } from "./types";

const RAW = process.env.NEXT_PUBLIC_SUBSTACK_URL?.trim().replace(/\/+$/, "") || "";

/** Substack publication address, or "" when not set up (or not a valid https URL). */
export const NEWSLETTER_URL = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(RAW) ? RAW : "";
export const newsletterEnabled = () => Boolean(NEWSLETTER_URL);
export const subscribeUrl = () => `${NEWSLETTER_URL}/subscribe`;
/** Substack's editor for a new post (Sam must be signed in to Substack). */
export const newIssueUrl = () => `${NEWSLETTER_URL}/publish/post?type=newsletter`;

export interface DigestItem {
  headline: string;
  comment: string;
  url: string;
  source?: string;
  sourceUrl?: string;
  date: string;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Website takes that went live in the last `days` days, newest first. */
export function weeklyItems(posts: Post[], stories: Story[], siteUrl: string, now = Date.now(), days = 7): DigestItem[] {
  const since = now - days * 864e5;
  return posts
    .filter((p) => p.platform === "site" && p.slug)
    .map((p) => ({ p, at: Date.parse(p.publishAt ?? p.postedAt) }))
    .filter(({ at }) => at > since && at <= now)
    .sort((a, b) => b.at - a.at)
    .map(({ p, at }) => {
      const s = stories.find((x) => x.id === p.storyId);
      return { headline: p.headline || s?.title || "Untitled", comment: p.comment, url: `${siteUrl}/takes/${p.slug}`, source: s?.source, sourceUrl: s?.url, date: new Date(at).toISOString() };
    });
}

/** The issue as rich text (pastes into Substack with links and formatting) and as plain text. */
export function digest(items: DigestItem[]): { title: string; html: string; text: string } {
  const title = `This week's takes: ${items.length} ${items.length === 1 ? "story" : "stories"}, one honest opinion each`;
  const intro = "The news that mattered this week, and what I think about it.";
  const html = [
    `<p>${esc(intro)}</p>`,
    ...items.map(
      (i) =>
        `<h3><a href="${esc(i.url)}">${esc(i.headline)}</a></h3><p><strong>${esc(i.comment)}</strong></p>` +
        (i.sourceUrl ? `<p>Source: <a href="${esc(i.sourceUrl)}">${esc(i.source || "original article")}</a></p>` : ""),
    ),
    `<p>Read every take at <a href="${esc(items[0]?.url.replace(/\/takes\/.*$/, "") ?? "")}">unwiredbrain.com</a>.</p>`,
  ].join("\n");
  const text = [
    intro,
    ...items.map((i) => `${i.headline}\n${i.comment}\n${i.url}${i.sourceUrl ? `\nSource: ${i.source || "original article"} ${i.sourceUrl}` : ""}`),
    "Read every take at unwiredbrain.com.",
  ].join("\n\n");
  return { title, html, text };
}
