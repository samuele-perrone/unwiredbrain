/**
 * Unwired Brain · YouTube download, as a standalone tool for any Mac.
 * Needs only Node 22.18+ (no npm install). Packaged as "Unwired Brain YouTube Download.app" (npm run package:youtube),
 * or run from the repo with `npm run youtube`. Opens http://127.0.0.1:4545 in the browser. Only this computer can reach it.
 * In the app (UB_APP=1) it quits by itself a few minutes after its browser tab is closed, or with the page's Quit button.
 * Logic lives in src/lib/youtube.ts + src/lib/ytdlp-core.ts (unit tested).
 */
import { exec } from "node:child_process";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { join } from "node:path";
import { markSvg } from "../../src/lib/brand-mark-svg.ts";
import { attachmentHeader, optionById, parseTime, trimRange } from "../../src/lib/youtube.ts";
import { downloadFile, lookup } from "../../src/lib/ytdlp-core.ts";

const PORT = Number(process.env.PORT) || 4545;
const HOST = "127.0.0.1";
const ID = /^[A-Za-z0-9_-]{11}$/;
const MIME: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", opus: "audio/ogg", wav: "audio/wav" };
const page = readFile(join(import.meta.dirname, "index.html"), "utf8");
const logo = markSvg({ color: "currentColor", pad: 0.08 });
// The page checks Start / End with the very same functions the server uses.
const shared = `${parseTime}\n${trimRange}`;
const APP = process.env.UB_APP === "1";
const IDLE_MS = Number(process.env.UB_IDLE_MS) || 3 * 60_000; // browsers slow background tabs' timers to once a minute, so allow a few missed pings

let active = 0; // downloads in progress
let lastPing = Date.now();
const quit = () => setTimeout(() => process.exit(0), 200);

const send = (res: ServerResponse, status: number, type: string, body: string) => {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(body);
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${HOST}:${PORT}`);
  // Only answer requests addressed to this computer (blocks other sites' pages poking the local port by DNS tricks).
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? "")) return send(res, 403, "text/plain", "Forbidden");
  try {
    if (url.pathname === "/api/quit" && req.method === "POST") {
      // Only this page may stop the tool (a form on another website would send its own Origin).
      if (req.headers.origin !== `http://${req.headers.host}`) return send(res, 403, "text/plain", "Forbidden");
      send(res, 200, "text/plain", "Stopped");
      return quit();
    }
    if (req.method !== "GET") return send(res, 405, "text/plain", "Method not allowed");

    if (url.pathname === "/api/ping") {
      lastPing = Date.now();
      res.writeHead(204, { "Cache-Control": "no-store" }).end();
      return;
    }

    if (url.pathname === "/") return send(res, 200, "text/html; charset=utf-8", (await page).replace("<!--LOGO-->", logo).replace("/*SHARED*/", () => shared));

    if (url.pathname === "/api/info") return send(res, 200, "application/json", JSON.stringify(await lookup(url.searchParams.get("url") ?? "")));

    if (url.pathname === "/api/file") {
      const v = url.searchParams.get("v") ?? "";
      const opt = optionById(url.searchParams.get("f") ?? "");
      const back = (error: string) => {
        const q = new URLSearchParams(ID.test(v) ? { v, error } : { error });
        res.writeHead(303, { Location: `/?${q}` }).end();
      };
      if (!ID.test(v) || !opt) return back("That link or format isn't valid.");
      const range = trimRange(url.searchParams.get("from"), url.searchParams.get("to"));
      if (!range.ok) return back(range.error);
      let file;
      active++;
      try {
        file = await downloadFile(opt, v, 30 * 60_000, range.trim);
      } catch (e) {
        active--;
        return back((e as Error).message);
      }
      res.writeHead(200, {
        "Content-Type": MIME[opt.ext] ?? "application/octet-stream",
        "Content-Length": String(file.size),
        "Content-Disposition": attachmentHeader(file.name),
        "Cache-Control": "no-store",
      });
      const stream = createReadStream(file.path);
      stream.on("close", () => {
        active--;
        lastPing = Date.now();
        void file.cleanup();
      });
      stream.pipe(res);
      return;
    }

    send(res, 404, "text/plain", "Not found");
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, "text/plain", "Something went wrong.");
  }
});

server.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code === "EADDRINUSE") {
    // Already running (opened twice): just bring its page up.
    console.error(`Port ${PORT} is busy: the tool is probably already running. Open http://${HOST}:${PORT}`);
    if (APP) return void exec(`open http://${HOST}:${PORT}`, () => process.exit(0));
  } else console.error(e);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const link = `http://${HOST}:${PORT}`;
  console.log(`\n  Unwired Brain · YouTube download\n  ${link}\n\n  ${APP ? `Started ${new Date().toISOString()}` : "Leave this window open while you use it. Press Ctrl+C to stop."}\n`);
  if (process.platform === "darwin" && !process.env.NO_OPEN) exec(`open ${link}`);
});

if (APP) setInterval(() => active === 0 && Date.now() - lastPing > IDLE_MS && process.exit(0), Math.min(15_000, IDLE_MS / 2)).unref();
