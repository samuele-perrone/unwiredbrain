import "server-only";
import { cleanArtist, entityCandidates, freeLicense, isSensitive, pickFresh, plausibleSubject, type CardPhoto } from "./pictures";
import type { TopicId } from "./types";

/**
 * Real pictures of a story's subject from Wikipedia and Wikimedia Commons, only when freely licensed, credited on the
 * card. For each named subject (exact Wikipedia article titles only, checked against the article's description):
 * up to ~20 wide photos of it on Commons (rallies, meetings, products, stadiums…) plus the article's main image
 * (portrait or logo). Each story gets a different one: photos already used by other stories are skipped while
 * others are left. No key needed.
 */
const UA = "UnwiredBrain/1.0 (https://unwiredbrain.com)";

async function api(host: "en.wikipedia.org" | "commons.wikimedia.org", params: Record<string, string>) {
  const url = `https://${host}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Wikimedia ${res.status}`);
  return res.json();
}

interface ImageInfo {
  thumburl?: string;
  url: string;
  descriptionurl: string;
  mime: string;
  width: number;
  height: number;
  extmetadata?: { Artist?: { value: string }; LicenseShortName?: { value: string } };
}

const II = { prop: "imageinfo", iiprop: "url|extmetadata|mime|size", iiurlwidth: "1200", iiextmetadatafilter: "Artist|LicenseShortName" };

function toPhoto(file: string, info: ImageInfo, subject: string): CardPhoto | null {
  const license = info.extmetadata?.LicenseShortName?.value?.trim();
  if (!freeLicense(license)) return null;
  const logo = info.mime === "image/svg+xml" || /logo|crest|badge|emblem|wordmark/i.test(file);
  return {
    from: "wikimedia",
    src: info.thumburl ?? info.url,
    by: cleanArtist(info.extmetadata?.Artist?.value) || "Wikimedia Commons",
    byUrl: info.descriptionurl,
    page: info.descriptionurl,
    alt: subject,
    license: license!,
    ...(logo ? { fit: "contain" as const } : info.height > info.width * 1.1 ? { focus: "top" as const } : {}),
  };
}

/** Wide photos of a subject on Commons whose file name mentions it (so they're of it, not just tagged with it). */
async function commonsPhotos(subject: string): Promise<CardPhoto[]> {
  const name = subject.replace(/\s*\(.*\)$/, "").replace(/,.*$/, "");
  const key = name.toLowerCase().split(" ").filter((w) => w.length > 2).at(-1) ?? name.toLowerCase();
  const data = await api("commons.wikimedia.org", { action: "query", generator: "search", gsrnamespace: "6", gsrlimit: "25", gsrsearch: `filetype:bitmap "${name}"`, ...II });
  const pages: { title: string; imageinfo?: ImageInfo[] }[] = data.query?.pages ?? [];
  return pages
    .filter((p) => {
      const info = p.imageinfo?.[0];
      const t = p.title.toLowerCase();
      return info && info.width >= 1000 && info.width >= info.height * 1.2 && t.includes(key) && !/signature|logo|map|flag|coat of arms|diagram|chart|graph|screenshot|poster/.test(t);
    })
    .map((p) => toPhoto(p.title.replace(/^File:/, ""), p.imageinfo![0], subject))
    .filter((p): p is CardPhoto => !!p);
}

/** Every free picture for one subject: its Commons photos, then the article's main image. Null = not a usable subject. */
async function picturesOf(candidate: string, topic: TopicId): Promise<CardPhoto[] | null> {
  const tries = topic === "sport" && !candidate.includes(" ") ? [`${candidate} F.C.`, candidate] : [candidate];
  for (const t of tries) {
    const page = (await api("en.wikipedia.org", { action: "query", redirects: "1", prop: "pageimages|pageprops|description", piprop: "name", pilicense: "free", titles: t })).query?.pages?.[0];
    if (!page || page.missing || page.pageprops?.disambiguation !== undefined) continue;
    // "Eagles" in a sport story is not the bird; "Root" is not part of a plant.
    if (!plausibleSubject(page.description, topic, candidate.includes(" "))) continue;
    const photos: CardPhoto[] = await commonsPhotos(page.title).catch((e) => (console.error(`[pictures] Commons search failed for ${page.title}:`, String(e)), []));
    if (page.pageimage && !/^Flag_of/i.test(page.pageimage)) {
      const info = (await api("en.wikipedia.org", { action: "query", titles: `File:${page.pageimage}`, ...II })).query?.pages?.[0]?.imageinfo?.[0];
      const lead = info ? toPhoto(page.pageimage, info, page.title) : null;
      if (lead) photos.push(lead);
    }
    return photos.length ? photos : null;
  }
  return null;
}

export interface PictureContext {
  /** Picture addresses already used by other stories (updated as pictures are handed out). */
  used: Set<string>;
  /** Pictures per subject, so one run looks each subject up once. */
  cache: Map<string, Promise<CardPhoto[] | null>>;
}

export const newPictureContext = (used: Iterable<string> = []): PictureContext => ({ used: new Set(used), cache: new Map() });

export async function findRealPhoto(id: string, title: string, summary: string, topic: TopicId, ctx: PictureContext = newPictureContext()): Promise<CardPhoto | null> {
  if (isSensitive(title)) return null;
  let fallback: CardPhoto | null = null;
  for (const name of entityCandidates(title, summary)) {
    const key = `${topic}:${name}`;
    if (!ctx.cache.has(key)) ctx.cache.set(key, picturesOf(name, topic).catch(() => null));
    const photos = await ctx.cache.get(key)!;
    if (!photos) continue;
    const { fresh, first } = pickFresh(photos, id, ctx.used);
    if (fresh) {
      ctx.used.add(fresh.src);
      return fresh;
    }
    fallback ??= first ?? null;
  }
  // Every picture of the subject is already in use: repeat one rather than show nothing.
  if (fallback) ctx.used.add(fallback.src);
  return fallback;
}
