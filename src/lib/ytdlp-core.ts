import { execFile } from "node:child_process";
import { createWriteStream, existsSync, statSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { clipSuffix, cookiesText, formatDuration, friendlyError, optionsFor, watchUrl, youtubeId, ytDlpArgs, type DownloadOption, type Trim } from "./youtube.ts";

/**
 * Runs yt-dlp + ffmpeg for the standalone Mac tool in `tools/youtube-download/`. Plain Node, no Next imports. Nothing is bundled: on first use each tool is fetched from its official GitHub release into
 * the temp folder (a few seconds on a cold server), or taken from Homebrew / YTDLP_PATH / FFMPEG_PATH when present.
 * `UB_YTDLP_FAKE=1` (Playwright) returns a canned video and never touches YouTube.
 */

const TOOLS = join(tmpdir(), "ub-tools");
const FFMPEG_RELEASE = "b6.1.1"; // eugeneware/ffmpeg-static
export const FAKE = process.env.UB_YTDLP_FAKE === "1";

function ytDlpAsset() {
  if (process.platform === "darwin") return "yt-dlp_macos";
  if (process.platform === "linux") return process.arch === "arm64" ? "yt-dlp_linux_aarch64" : "yt-dlp_linux";
  throw new Error(`No yt-dlp build for ${process.platform}`);
}

async function download(url: string, dest: string, gunzip = false) {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`Couldn't fetch ${url}: ${res.status}`);
  const part = `${dest}.${process.pid}.part`;
  const body = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream);
  await (gunzip ? pipeline(body, createGunzip(), createWriteStream(part)) : pipeline(body, createWriteStream(part)));
  await chmod(part, 0o755);
  await rename(part, dest);
}

const pending = new Map<string, Promise<string>>();
function tool(name: "yt-dlp" | "ffmpeg"): Promise<string> {
  const env = name === "yt-dlp" ? process.env.YTDLP_PATH : process.env.FFMPEG_PATH;
  if (env) return Promise.resolve(env);
  for (const dir of ["/opt/homebrew/bin", "/usr/local/bin"]) if (existsSync(join(dir, name))) return Promise.resolve(join(dir, name));
  const dest = join(TOOLS, name);
  // YouTube changes often and yt-dlp keeps up: refresh our own copy once a week (keep the old one if that fails).
  if (existsSync(dest) && (name === "ffmpeg" || Date.now() - statSync(dest).mtimeMs < 7 * 864e5)) return Promise.resolve(dest);
  if (!pending.has(name)) {
    const url =
      name === "yt-dlp"
        ? `https://github.com/yt-dlp/yt-dlp/releases/latest/download/${ytDlpAsset()}`
        : `https://github.com/eugeneware/ffmpeg-static/releases/download/${FFMPEG_RELEASE}/ffmpeg-${process.platform}-${process.arch}.gz`;
    pending.set(
      name,
      mkdir(TOOLS, { recursive: true })
        .then(() => download(url, dest, name === "ffmpeg"))
        .then(() => dest)
        .catch((e) => {
          if (existsSync(dest)) return dest;
          throw e;
        })
        .finally(() => pending.delete(name)),
    );
  }
  return pending.get(name)!;
}

/** Spare-account cookies (see `cookiesText`): signed-in viewers get past YouTube's "not a bot" check far more often. */
export const COOKIES = cookiesText(process.env.YTDLP_COOKIES);

async function run(args: string[], timeoutMs: number): Promise<string> {
  const bin = await tool("yt-dlp");
  // yt-dlp rewrites the cookie file as it goes, so each run gets its own private copy.
  const cookieDir = COOKIES ? await mkdtemp(join(tmpdir(), "ub-ck-")) : null;
  const cookieArgs: string[] = [];
  if (cookieDir) {
    await writeFile(join(cookieDir, "cookies.txt"), COOKIES!, { mode: 0o600 });
    cookieArgs.push("--cookies", join(cookieDir, "cookies.txt"));
  }
  try {
    return await new Promise((resolve, reject) => {
      execFile(bin, [...cookieArgs, ...args], { timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, HOME: tmpdir() } }, (err, stdout, stderr) => {
        if (!err) return resolve(stdout);
        // The real reason, in the Terminal window (no secrets in yt-dlp's errors).
        console.error(`[yt-dlp] failed (cookies: ${COOKIES ? "yes" : "no"}):`, (stderr || err.message).split("\n").filter((l) => /ERROR|WARNING/.test(l)).slice(-4).join(" | ") || err.message);
        reject(new Error(friendlyError(`${stderr}\n${err.message}`), { cause: stderr }));
      });
    });
  } finally {
    if (cookieDir) await rm(cookieDir, { recursive: true, force: true });
  }
}

export interface VideoInfo {
  id: string;
  title: string;
  channel?: string;
  duration?: number;
  thumbnail?: string;
  heights: number[];
}

export async function videoInfo(id: string): Promise<VideoInfo> {
  if (FAKE) return { id, title: "Sample video for tests", channel: "Unwired Brain", duration: 212, heights: [144, 360, 720, 1080] };
  const json = JSON.parse(await run(["-J", "--no-playlist", "--js-runtimes", `node:${process.execPath}`, watchUrl(id)], 60_000));
  const heights = [...new Set<number>((json.formats ?? []).filter((f: { vcodec?: string; height?: number }) => f.vcodec !== "none" && f.height).map((f: { height: number }) => f.height))].sort((a, b) => a - b);
  return { id, title: json.title ?? id, channel: json.channel ?? json.uploader, duration: json.duration, thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, heights };
}

export interface DownloadedFile {
  path: string;
  name: string;
  size: number;
  cleanup: () => Promise<void>;
}

/** Downloads (and converts) one option into a fresh temp folder. Call `cleanup` once the file has been sent. */
export async function downloadFile(opt: DownloadOption, id: string, timeoutMs: number, trim?: Trim): Promise<DownloadedFile> {
  const dir = await mkdtemp(join(tmpdir(), "ub-dl-"));
  const cleanup = () => rm(dir, { recursive: true, force: true });
  try {
    if (FAKE) {
      const name = `Sample video for tests${clipSuffix(trim)}.${opt.ext}`;
      const path = join(dir, name);
      await writeFile(path, `fake ${opt.id} for ${id}${trim ? ` from ${trim.start} to ${trim.end ?? "end"}` : ""}`);
      return { path, name, size: (await stat(path)).size, cleanup };
    }
    const ffmpeg = await tool("ffmpeg");
    await run(ytDlpArgs(opt, id, dir, { ffmpeg, node: process.execPath }, undefined, trim), timeoutMs);
    const name = (await readdir(dir)).find((f) => f.endsWith(`.${opt.ext}`));
    if (!name) throw new Error(friendlyError("max-filesize"));
    const path = join(dir, name);
    return { path, name, size: (await stat(path)).size, cleanup };
  } catch (e) {
    await cleanup();
    throw e;
  }
}

export type Lookup =
  | { ok: true; id: string; title: string; channel?: string; duration: string; seconds?: number; thumbnail?: string; video: DownloadOption[]; audio: DownloadOption[] }
  | { ok: false; error: string };

/** A pasted link → the video's details and the formats it can be downloaded in. */
export async function lookup(url: string): Promise<Lookup> {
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
      seconds: info.duration,
      thumbnail: info.thumbnail,
      video: options.filter((o) => o.kind === "video"),
      audio: options.filter((o) => o.kind === "audio"),
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
