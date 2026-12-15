import { NextResponse, type NextRequest } from "next/server";
import { recordEvent } from "@/lib/social";
import { allItems } from "@/lib/news";
import { eventKey, isBot } from "@/lib/event-key";

// Read counts, sent by the feed with navigator.sendBeacon: "view" (a card stayed on screen) and "click" (the original
// article was opened). Used for the Most read board and Studio → Insights (with the story's topic and outlet).
// No cookie: each reader counts once per item per day through an anonymous hash (lib/event-key.ts).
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
  if (isBot(req.headers)) return new NextResponse(null, { status: 204 });
  const item = (await allItems().catch(() => [])).find((i) => i.id === id);
  await recordEvent(await eventKey(req.headers, id, kind), id, kind, item ? { topic: item.topic, source: item.kind === "take" ? "Unwired Brain" : item.source } : {});
  return new NextResponse(null, { status: 204 });
}
