/**
 * YouTube downloader (studio only): link parsing, the download options and the yt-dlp arguments for each.
 * Pure functions so they can be unit tested; the process runner lives in `ytdlp-core.ts`; both power the Mac tool in `tools/youtube-download/`.
 */

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "www.youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"]);
const ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character video id from any usual YouTube link (watch, youtu.be, shorts, live, embed), or null. */
export function youtubeId(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || !HOSTS.has(u.hostname.toLowerCase())) return null;
  const parts = u.pathname.split("/").filter(Boolean);
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const id = host === "youtu.be" ? parts[0] : parts[0] === "watch" || parts.length === 0 ? u.searchParams.get("v") : ["shorts", "live", "embed", "v"].includes(parts[0]) ? parts[1] : null;
  return id && ID.test(id) ? id : null;
}

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

export interface DownloadOption {
  id: string;
  label: string;
  detail: string;
  kind: "video" | "audio";
  ext: string;
  /** Video: the tallest picture wanted (undefined = best available). */
  height?: number;
}

const HEIGHTS = [2160, 1440, 1080, 720, 480, 360];
const HEIGHT_NAME: Record<number, string> = { 2160: "4K", 1440: "1440p", 1080: "1080p", 720: "720p", 480: "480p", 360: "360p" };

export const AUDIO_OPTIONS: DownloadOption[] = [
  { id: "mp3", label: "MP3", detail: "Plays everywhere", kind: "audio", ext: "mp3" },
  { id: "m4a", label: "M4A", detail: "AAC, Apple's default", kind: "audio", ext: "m4a" },
  { id: "opus", label: "Opus", detail: "Smallest file", kind: "audio", ext: "opus" },
  { id: "wav", label: "WAV", detail: "Uncompressed, for editing", kind: "audio", ext: "wav" },
];

/** Every option the file route accepts. */
export function allOptions(): DownloadOption[] {
  return [
    { id: "mp4-best", label: "MP4 · Best", detail: "Highest quality", kind: "video", ext: "mp4" },
    ...HEIGHTS.map((h) => ({ id: `mp4-${h}`, label: `MP4 · ${HEIGHT_NAME[h]}`, detail: h >= 1440 ? "Large file" : h <= 480 ? "Small file" : "Good for phones", kind: "video" as const, ext: "mp4", height: h })),
    { id: "webm", label: "WebM · Best", detail: "VP9/AV1 + Opus", kind: "video", ext: "webm" },
    ...AUDIO_OPTIONS,
  ];
}

export const optionById = (id: string) => allOptions().find((o) => o.id === id);

/** The options worth showing for a video: picture sizes it actually has (up to its tallest), plus best, WebM and audio. */
export function optionsFor(heights: number[]): DownloadOption[] {
  // 0.9: letterboxed videos report odd heights (1072 for 1080p).
  return allOptions().filter((o) => o.kind === "audio" || o.height === undefined || heights.some((h) => h >= o.height! * 0.9));
}

export interface ToolPaths {
  ffmpeg: string;
  node: string;
}

/** yt-dlp arguments for one option. The URL is rebuilt from the id, so nothing the user typed reaches the command line. */
export function ytDlpArgs(opt: DownloadOption, id: string, dir: string, tools: ToolPaths, maxFilesize?: string): string[] {
  const common = [
    "--no-playlist",
    "--no-progress",
    "--no-mtime",
    "--windows-filenames",
    "--ffmpeg-location", tools.ffmpeg,
    "--js-runtimes", `node:${tools.node}`,
    "-P", dir,
    "-o", "%(title).150B.%(ext)s",
    ...(maxFilesize ? ["--max-filesize", maxFilesize] : []),
  ];
  let fmt: string[];
  if (opt.kind === "audio") {
    fmt = ["-f", opt.id === "m4a" ? "ba[ext=m4a]/ba/b" : "ba/b", "-x", "--audio-format", opt.ext, "--audio-quality", "0"];
  } else if (opt.ext === "webm") {
    fmt = ["-f", "bv*[ext=webm]+ba[ext=webm]/b[ext=webm]", "--merge-output-format", "webm"];
  } else {
    // Prefer the tallest picture up to the cap, then H.264 + AAC so it plays on iPhone and in every editor.
    fmt = ["-f", "bv*+ba/b", "-S", `${opt.height ? `res:${opt.height}` : "res"},vcodec:h264,acodec:m4a`, "--merge-output-format", "mp4"];
  }
  return [...common, ...fmt, watchUrl(id)];
}

/**
 * YouTube cookies for yt-dlp (`YTDLP_COOKIES`): a Netscape cookies.txt from a spare Google account, pasted as is or
 * base64-encoded (easier in an env var). Returns the file text, or null when unset or not a cookies file.
 */
export function cookiesText(value?: string): string | null {
  const v = value?.trim();
  if (!v) return null;
  const looksLikeCookies = (t: string) => t.split(/\r?\n/).some((l) => /^(#HttpOnly_)?\.?([\w-]+\.)*youtube\.com\t/.test(l));
  if (looksLikeCookies(v)) return v.endsWith("\n") ? v : `${v}\n`;
  try {
    const decoded = Buffer.from(v.replace(/\s+/g, ""), "base64").toString("utf8");
    return looksLikeCookies(decoded) ? (decoded.endsWith("\n") ? decoded : `${decoded}\n`) : null;
  } catch {
    return null;
  }
}

/** A readable reason from yt-dlp's error output. */
export function friendlyError(stderr: string): string {
  if (/confirm you.re not a bot|sign in to confirm|HTTP Error 429|too many requests/i.test(stderr))
    return "YouTube is blocking downloads from this connection for now. Try again in a while, or update yt-dlp (brew upgrade yt-dlp).";
  if (/private video/i.test(stderr)) return "This video is private.";
  if (/age.?restricted|confirm your age/i.test(stderr)) return "This video is age-restricted, so it can't be downloaded without signing in.";
  if (/members.only|join this channel/i.test(stderr)) return "This video is for channel members only.";
  if (/video (is )?unavailable|not available|has been removed/i.test(stderr)) return "This video isn't available.";
  if (/live event|is live|premieres in/i.test(stderr)) return "Live streams and premieres can't be downloaded until they've finished.";
  if (/File is larger than max-filesize|max-filesize/i.test(stderr)) return "That file is too big. Pick a smaller quality, or audio only.";
  if (/timed out|ETIMEDOUT|SIGTERM/i.test(stderr)) return "It took too long. Pick a smaller quality, or audio only.";
  return "The download didn't work. Try another format, or try again in a minute.";
}

/** `Content-Disposition` for a file name that may contain any characters. */
export function attachmentHeader(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "'");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || seconds < 0) return "";
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = Math.floor(seconds % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
