import "server-only";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { ANON_COOKIE, ONBOARDED_COOKIE, USER_COOKIE, readUserSession } from "./google";
import { getReactions, getUser, type User } from "./social";
import type { Reaction } from "./recommend";

/** Who is reading: a signed-in Google user, an anonymous device that has reacted before, or a first-time visitor. */
export interface Viewer {
  user: User | null;
  /** Id that reactions are saved under (user id, or the anonymous device id), null before the first reaction. */
  actor: string | null;
  reactions: Reaction[];
  /** Finished or skipped the swipe deck on this device. */
  onboarded: boolean;
}

const ANON = /^a:[A-Za-z0-9_-]{16,64}$/;

export async function getViewer(): Promise<Viewer> {
  await io(); // per request (reads the clock for session expiry), never part of a prerender
  const jar = await cookies();
  const userId = await readUserSession(jar.get(USER_COOKIE)?.value);
  const user = userId ? await getUser(userId).catch(() => null) : null;
  const anon = jar.get(ANON_COOKIE)?.value;
  const actor = user?.id ?? (anon && ANON.test(anon) ? anon : null);
  const reactions = actor ? await getReactions(actor).catch(() => []) : [];
  // The deck shows until it's finished or skipped on this device (signed-in readers with likes already have a profile).
  return { user, actor, reactions, onboarded: jar.has(ONBOARDED_COOKIE) || (!!user && reactions.length > 0) };
}

const YEAR = 365 * 86400;
export const cookieOpts = (maxAge = YEAR) => ({ httpOnly: true, sameSite: "lax" as const, secure: (process.env.APP_URL ?? "").startsWith("https://"), path: "/", maxAge });

/** The actor for a reaction: the signed-in user, else this device's anonymous id (created on first use). */
export async function actorForWrite(): Promise<string> {
  const jar = await cookies();
  const userId = await readUserSession(jar.get(USER_COOKIE)?.value);
  if (userId && (await getUser(userId))) return userId;
  const anon = jar.get(ANON_COOKIE)?.value;
  if (anon && ANON.test(anon)) return anon;
  const id = `a:${Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString("base64url")}`;
  jar.set(ANON_COOKIE, id, cookieOpts());
  return id;
}
