import "server-only";
import { isSensitive, photoQuery, pickIndex, type StockPhoto } from "./pictures";

/**
 * Free stock photos from Pexels (pexels.com/api: free for commercial use, credit the photographer). Needs
 * PEXELS_API_KEY; without it every card uses the topic artwork. Limits: 200 searches an hour, 20,000 a month.
 */
export const pexelsConfigured = () => Boolean(process.env.PEXELS_API_KEY);

interface PexelsPhoto {
  url: string;
  photographer: string;
  photographer_url: string;
  alt?: string;
  src: { landscape: string; large: string };
}

/** A photo for this headline, or null when it's a sensitive story or nothing matches (the artwork is used then). */
export async function findPhoto(id: string, title: string): Promise<StockPhoto | null> {
  if (!pexelsConfigured() || isSensitive(title)) return null;
  const query = photoQuery(title);
  if (!query) return null;
  const url = `https://api.pexels.com/v1/search?${new URLSearchParams({ query, per_page: "8", orientation: "landscape", size: "medium" })}`;
  const res = await fetch(url, { headers: { Authorization: process.env.PEXELS_API_KEY! }, signal: AbortSignal.timeout(8000) });
  if (res.status === 429) throw new Error("Pexels rate limit");
  if (!res.ok) return null;
  const photos = ((await res.json()) as { photos?: PexelsPhoto[] }).photos ?? [];
  const p = photos.at(pickIndex(id, photos.length));
  if (!p) return null;
  return { src: p.src.landscape, by: p.photographer, byUrl: p.photographer_url, page: p.url, ...(p.alt ? { alt: p.alt } : {}) };
}
