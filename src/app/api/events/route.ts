import { NextResponse, type NextRequest } from "next/server";
import { recordEvent } from "@/lib/social";
import { hmac } from "@/lib/session";

// Leaderboard counts, sent by the feed with navigator.sendBeacon: "view" (a card stayed on screen) and "click"
// (the original article was opened). No cookie: each reader counts once per item per day through an anonymous,
// salted hash of their connection that can't be turned back into an address.
const ID = /^(take:)?[A-Za-z0-9_-]{4,64}$/;

export async function POST(req: NextRequest) {
  let body: { id?: unknown; kind?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const { id, kind } = body;
  if (typeof id !== "string" || !ID.test(id) || (kind !== "view" && kind !== "click")) return new NextResponse(null, { status: 400 });
  if (/bot|crawl|spider|preview/i.test(req.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 204 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const day = new Date().toISOString().slice(0, 10);
  const key = (await hmac(`event:${day}:${ip}:${req.headers.get("user-agent") ?? ""}:${id}:${kind}`)).slice(0, 24);
  await recordEvent(key, id, kind);
  return new NextResponse(null, { status: 204 });
}
