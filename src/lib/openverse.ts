import "server-only";
import { isSensitive, photoQuery, pickIndex, titleMatches, type CardPhoto } from "./pictures";

/**
 * Free photos matching a headline's key words from Openverse (openverse.org, by WordPress): Creative Commons and
 * public-domain images from Flickr, Wikimedia and others. No key needed (1,000 searches a day). Only licences that
 * allow commercial use and cropping (CC0, public domain, CC BY, CC BY-SA), always credited on the card.
 */
const UA = "UnwiredBrain/1.0 (https://unwiredbrain.com)";

interface Result {
  url: string;
  creator?: string;
  license: string;
  license_version?: string;
  foreign_landing_url: string;
  title?: string;
  width?: number;
}

const licenseName = (l: string, v?: string) => (l === "cc0" ? "CC0" : l === "pdm" ? "Public domain" : `CC ${l.toUpperCase()}${v ? ` ${v}` : ""}`);

async function search(q: string): Promise<Result[]> {
  const url = `https://api.openverse.org/v1/images/?${new URLSearchParams({ q, license: "cc0,pdm,by,by-sa", aspect_ratio: "wide", mature: "false", page_size: "8" })}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
  if (res.status === 429) throw new Error("Openverse rate limit");
  if (!res.ok) return [];
  return (((await res.json()) as { results?: Result[] }).results ?? []).filter((r) => (r.width ?? 0) >= 800);
}

/** A photo for this headline, or null for sensitive stories or no match (the topic artwork shows then). */
export async function findStockPhoto(id: string, title: string, summary = ""): Promise<CardPhoto | null> {
  if (isSensitive(title)) return null;
  const words = photoQuery(title, summary).split(" ").filter(Boolean);
  // Most specific first: all key words, then the two longest (one word alone is too vague to be "related").
  for (const q of [words.join(" "), words.slice(0, 2).join(" ")].filter((q, i, all) => q.includes(" ") && all.indexOf(q) === i)) {
    // Related = every key word appears in the photo's own title (tags proved too loose).
    const results = (await search(q)).filter((r) => titleMatches(r.title ?? "", q));
    const r = results.at(pickIndex(id, results.length));
    if (r)
      return {
        from: "openverse",
        src: r.url,
        by: (r.creator ?? "Unknown").slice(0, 60),
        byUrl: r.foreign_landing_url,
        page: r.foreign_landing_url,
        ...(r.title ? { alt: r.title.slice(0, 120) } : {}),
        license: licenseName(r.license, r.license_version),
      };
  }
  return null;
}
