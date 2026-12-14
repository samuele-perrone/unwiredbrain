import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { requireStudio } from "@/lib/guard";
import { attachmentHeader, optionById } from "@/lib/youtube";
import { downloadFile } from "@/lib/ytdlp";

// Downloading and converting a long video takes a while; Vercel stops the function after this many seconds.
export const maxDuration = 300;

const MIME: Record<string, string> = { mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", opus: "audio/ogg", wav: "audio/wav" };

/** GET /studio/download/file?v=<id>&f=<option>: the finished file as a download. Errors go back to the page. */
export async function GET(req: NextRequest) {
  const v = req.nextUrl.searchParams.get("v") ?? "";
  const opt = optionById(req.nextUrl.searchParams.get("f") ?? "");
  const back = (error: string) => {
    const q = new URLSearchParams();
    if (/^[A-Za-z0-9_-]{11}$/.test(v)) q.set("v", v);
    q.set("error", error);
    // Relative, so it stays on the host the browser used (and its login cookie).
    return new Response(null, { status: 303, headers: { Location: `/studio/download?${q}` } });
  };
  try {
    await requireStudio();
  } catch {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(v) || !opt) return back("That link or format isn't valid.");

  let file;
  try {
    file = await downloadFile(opt, v, (maxDuration - 20) * 1000);
  } catch (e) {
    return back((e as Error).message);
  }
  const node = createReadStream(file.path);
  node.on("close", () => void file.cleanup());
  return new Response(Readable.toWeb(node) as ReadableStream, {
    headers: {
      "Content-Type": MIME[opt.ext] ?? "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": attachmentHeader(file.name),
      "Cache-Control": "private, no-store",
    },
  });
}
