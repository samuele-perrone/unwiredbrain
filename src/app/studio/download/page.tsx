import type { Metadata } from "next";
import { Downloader } from "./downloader";

export const metadata: Metadata = { title: "Download", robots: { index: false, follow: false } };
// Looking a video up can take a while on a cold server.
export const maxDuration = 120;

/** Hidden studio tool (not in the menu): paste a YouTube link, download the video or just the audio. */
export default async function DownloadPage({ searchParams }: PageProps<"/studio/download">) {
  const q = await searchParams;
  const v = typeof q.v === "string" && /^[A-Za-z0-9_-]{11}$/.test(q.v) ? q.v : "";
  const error = typeof q.error === "string" ? q.error.slice(0, 300) : "";
  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <div>
        <div className="label">Studio tool</div>
        <h1 className="font-display text-3xl font-semibold">YouTube download</h1>
        <p className="text-ink2 text-sm mt-1">Paste a YouTube link, then pick the video or audio format you want.</p>
      </div>
      <Downloader initialUrl={v ? `https://www.youtube.com/watch?v=${v}` : ""} initialError={error} />
    </div>
  );
}
