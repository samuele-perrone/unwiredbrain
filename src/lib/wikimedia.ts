import "server-only";
import { cleanArtist, entityCandidates, freeLicense, isSensitive, plausibleSubject, type CardPhoto } from "./pictures";
import type { TopicId } from "./types";

/**
 * Real pictures of a story's subject: the main image of the matching English Wikipedia article (a portrait, a team
 * car, a company logo…), only when Wikimedia marks it freely licensed, with the photographer and licence credited.
 * No key needed. Exact article titles only (no fuzzy search), so a wrong match is unlikely.
 */
const API = "https://en.wikipedia.org/w/api.php";
const UA = "UnwiredBrain/1.0 (https://unwiredbrain.com)";

async function wiki(params: Record<string, string>) {
  const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  return res.json();
}

export async function findRealPhoto(title: string, summary: string, topic: TopicId): Promise<CardPhoto | null> {
  if (isSensitive(title)) return null;
  for (const name of entityCandidates(title, summary)) {
    // Single-word club names in sport mean the club ("Arsenal" → Arsenal F.C.).
    const tries = topic === "sport" && !name.includes(" ") ? [`${name} F.C.`, name] : [name];
    for (const t of tries) {
      const page = (await wiki({ action: "query", redirects: "1", prop: "pageimages|pageprops|description", piprop: "name", pilicense: "free", titles: t })).query?.pages?.[0];
      if (!page || page.missing || page.pageprops?.disambiguation !== undefined || !page.pageimage) continue;
      // "Eagles" in a sport story is not the bird; "Root" is not part of a plant.
      if (!plausibleSubject(page.description, topic, name.includes(" "))) continue;
      // A country's flag says nothing about the story.
      if (/^Flag_of/i.test(page.pageimage)) continue;
      const info = (
        await wiki({ action: "query", prop: "imageinfo", iiprop: "url|extmetadata|mime|size", iiurlwidth: "1200", iiextmetadatafilter: "Artist|LicenseShortName", titles: `File:${page.pageimage}` })
      ).query?.pages?.[0]?.imageinfo?.[0];
      const license = info?.extmetadata?.LicenseShortName?.value as string | undefined;
      if (!info || !freeLicense(license)) continue;
      const logo = info.mime === "image/svg+xml" || /logo|crest|badge|emblem|wordmark/i.test(page.pageimage);
      return {
        from: "wikimedia",
        src: info.thumburl ?? info.url,
        by: cleanArtist(info.extmetadata?.Artist?.value) || "Wikimedia Commons",
        byUrl: info.descriptionurl,
        page: info.descriptionurl,
        alt: page.title,
        license: license!.trim(),
        ...(logo ? { fit: "contain" as const } : info.height > info.width * 1.1 ? { focus: "top" as const } : {}),
      };
    }
  }
  return null;
}
