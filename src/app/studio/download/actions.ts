"use server";

import { requireStudio } from "@/lib/guard";
import { formatDuration, optionsFor, youtubeId, type DownloadOption } from "@/lib/youtube";
import { videoInfo } from "@/lib/ytdlp";

export type Lookup =
  | { ok: true; id: string; title: string; channel?: string; duration: string; thumbnail?: string; video: DownloadOption[]; audio: DownloadOption[] }
  | { ok: false; error: string };

/** Looks up a YouTube link and returns the formats it can be downloaded in. */
export async function lookupVideo(url: string): Promise<Lookup> {
  try {
    await requireStudio();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const id = youtubeId(url);
  if (!id) return { ok: false, error: "That doesn't look like a YouTube video link." };
  try {
    const info = await videoInfo(id);
    const options = optionsFor(info.heights);
    return {
      ok: true,
      id,
      title: info.title,
      channel: info.channel,
      duration: formatDuration(info.duration),
      thumbnail: info.thumbnail,
      video: options.filter((o) => o.kind === "video"),
      audio: options.filter((o) => o.kind === "audio"),
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
