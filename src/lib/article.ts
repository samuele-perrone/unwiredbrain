import "server-only";
import { Agent, fetch as ufetch } from "undici";

// Some news sites (Yahoo) send >16KB of headers, which Node's default fetch rejects.
const agent = new Agent({ maxHeaderSize: 128 * 1024 });

const UA = "Mozilla/5.0 (compatible; UnwiredBrain/0.1; personal news reader)";

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

export const stripTags = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

function meta(html: string, key: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']+)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${key}["']`, "i");
  const m = html.match(re) ?? html.match(re2);
  return m ? decode(m[1]) : undefined;
}

export interface Article {
  url: string;
  title: string;
  source: string;
  description: string;
  image?: string;
  text: string;
}

/** Fetch an article page and pull out title, source and readable paragraph text. */
export async function fetchArticle(rawUrl: string): Promise<Article> {
  const url = new URL(rawUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Only web links are supported.");
  const res = await ufetch(url, { dispatcher: agent, headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`The site answered ${res.status}. Try pasting a different link.`);
  const html = await res.text();
  const title = meta(html, "og:title") ?? stripTags(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? url.hostname);
  const source = meta(html, "og:site_name") ?? url.hostname.replace(/^www\./, "");
  const description = meta(html, "og:description") ?? meta(html, "description") ?? "";
  const rawImage = meta(html, "og:image") ?? meta(html, "og:image:url") ?? meta(html, "twitter:image") ?? meta(html, "twitter:image:src");
  let image: string | undefined;
  try {
    image = rawImage ? new URL(rawImage, res.url || url).toString() : undefined;
  } catch {
    image = undefined;
  }
  const clean = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav[\s\S]*?<\/nav>|<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/gi, "");
  // Prefer the <article> element when the page has one; fall back to the whole page.
  const articles = [...clean.matchAll(/<article[\s\S]*?<\/article>/gi)].map((m) => m[0]).sort((a, b) => b.length - a.length);
  const body = articles[0] && articles[0].length > 1500 ? articles[0] : clean;
  const paras = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((p) => p.length > 60 && !/^skip to /i.test(p));
  return { url: res.url || url.toString(), title, source, description, image, text: paras.join("\n\n").slice(0, 12000) };
}
