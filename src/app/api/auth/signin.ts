import "server-only";
import { NextResponse } from "next/server";
import { USER_COOKIE, createUserSession } from "@/lib/google";
import { mergeActor, upsertUser, type User } from "@/lib/social";
import { cookieOpts } from "@/lib/viewer";

/** Saves the account, moves this device's anonymous likes/stars onto it, and sets the session cookie. */
export async function finishSignIn(base: string, profile: Omit<User, "topics">, anon: string | undefined, next: string) {
  const user = await upsertUser(profile);
  if (anon?.startsWith("a:")) await mergeActor(anon, user.id);
  const res = NextResponse.redirect(new URL(next, base));
  const s = await createUserSession(user.id);
  res.cookies.set(USER_COOKIE, s.value, cookieOpts(s.maxAge));
  return res;
}
