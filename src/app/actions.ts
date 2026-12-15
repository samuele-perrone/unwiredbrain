"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { allItems } from "@/lib/news";
import { snapshot } from "@/lib/feed";
import { ONBOARDED_COOKIE, USER_COOKIE, readUserSession } from "@/lib/google";
import { deleteUser, getReactions, getUser, react, setTopics } from "@/lib/social";
import { actorForWrite, cookieOpts } from "@/lib/viewer";
import { TOPICS } from "@/lib/topics";
import type { TopicId } from "@/lib/types";
import type { Reaction } from "@/lib/recommend";

// Public server actions (readers, not the studio). They only ever change the caller's own data.

export interface ReactState {
  vote: Reaction["vote"];
  starred: boolean;
}

/** Like (1), dislike (-1) or clear (0) a story, and/or star it. Works before signing in (saved for this device). */
export async function reactTo(itemId: string, change: { vote?: number; starred?: boolean }): Promise<ReactState> {
  if (typeof itemId !== "string" || itemId.length > 80) throw new Error("Unknown story");
  const vote = change.vote === undefined ? undefined : ([-1, 0, 1].includes(change.vote) ? (change.vote as Reaction["vote"]) : 0);
  const starred = change.starred === undefined ? undefined : Boolean(change.starred);
  const actor = await actorForWrite();
  const item = (await allItems()).find((i) => i.id === itemId);
  // Old stories leave the feed after a few days; they can still be un-starred from the saved copy.
  const saved = item ? snapshot(item) : (await getReactions(actor)).find((r) => r.itemId === itemId)?.item;
  if (!saved) throw new Error("That story isn't available any more.");
  const r = await react(actor, saved, { vote, starred });
  return { vote: r.vote, starred: r.starred };
}

/** Finished (or skipped) the first-visit swipe deck. */
export async function finishOnboarding() {
  (await cookies()).set(ONBOARDED_COOKIE, "1", cookieOpts());
  refresh();
}

async function signedInUser() {
  const id = await readUserSession((await cookies()).get(USER_COOKIE)?.value);
  const user = id ? await getUser(id) : null;
  if (!user) redirect("/account");
  return user;
}

/** "Your topics": the topics this reader's feed shows (all ticked = everything). */
export async function saveTopics(form: FormData) {
  const user = await signedInUser();
  const valid = new Set(TOPICS.map((t) => t.id));
  const picked = form.getAll("topic").map(String).filter((t): t is TopicId => valid.has(t as TopicId));
  await setTopics(user.id, picked.length === 0 || picked.length === TOPICS.length ? null : picked);
  redirect("/?saved=topics");
}

export async function signOut() {
  (await cookies()).delete(USER_COOKIE);
  redirect("/");
}

export async function deleteAccount(form: FormData) {
  const user = await signedInUser();
  if (form.get("confirm") !== "delete") redirect("/account?error=confirm");
  await deleteUser(user.id);
  const jar = await cookies();
  jar.delete(USER_COOKIE);
  redirect("/?deleted=1");
}
