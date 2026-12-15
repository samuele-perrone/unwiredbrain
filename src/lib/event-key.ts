import "server-only";
import { hmac } from "./session";

/**
 * The anonymous, one-way key that makes each reader count once per item per kind per day, without a cookie:
 * a salted hash of the date, connection address and browser. It can't be turned back into an address.
 */
export async function eventKey(h: Headers, id: string, kind: string) {
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const day = new Date().toISOString().slice(0, 10);
  return (await hmac(`event:${day}:${ip}:${h.get("user-agent") ?? ""}:${id}:${kind}`)).slice(0, 24);
}

export const isBot = (h: Headers) => /bot|crawl|spider|preview/i.test(h.get("user-agent") ?? "");
