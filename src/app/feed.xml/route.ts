import { readDB } from "@/lib/store";
import { isLive } from "@/lib/posts";
import { postHref } from "@/lib/slug";
import { SITE_NAME, SITE_URL, TAGLINE } from "@/lib/site";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** RSS 2.0 feed of the latest takes, for feed readers and news aggregators. */
export async function GET() {
  const db = await readDB();
  const takes = db.posts
    .filter((p) => p.platform === "site" && isLive(p))
    .sort((a, b) => (b.publishAt ?? b.postedAt).localeCompare(a.publishAt ?? a.postedAt))
    .slice(0, 30);
  const items = takes
    .map((p) => {
      const story = db.stories.find((s) => s.id === p.storyId);
      const url = `${SITE_URL}${postHref(p)}`;
      const body = `<p><strong>${esc(p.comment)}</strong></p>${p.text ? `<p>${esc(p.text)}</p>` : ""}${story ? `<p>Source: <a href="${esc(story.url)}">${esc(story.source || story.title)}</a></p>` : ""}`;
      return `<item><title>${esc(p.headline ?? story?.title ?? SITE_NAME)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${new Date(p.publishAt ?? p.postedAt).toUTCString()}</pubDate><description><![CDATA[${body}]]></description></item>`;
    })
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${SITE_NAME}</title><link>${SITE_URL}</link><description>${esc(TAGLINE)}</description><language>en-gb</language><atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>${items}</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}
