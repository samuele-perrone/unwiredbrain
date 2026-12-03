import type { Post } from "./types";

/** Sam is in London: show dates/times in his zone regardless of server timezone. */
export const TZ = "Europe/London";

export const isLive = (p: Post, now = Date.now()) => !p.publishAt || Date.parse(p.publishAt) <= now;

export const isScheduled = (p: Post, now = Date.now()) => !isLive(p, now);

/** Website posts whose time has come and whose X share hasn't been done yet. */
export const dueShares = (posts: Post[], now = Date.now()) => posts.filter((p) => p.xShare && !p.xShare.done && isLive(p, now));

export const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
