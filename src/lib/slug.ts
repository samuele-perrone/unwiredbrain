import type { Post, Story } from "./types";

/** "Bitcoin is safe “for now”. Comforting." → "bitcoin-is-safe-for-now-comforting" (max ~60 chars, word boundary). */
export function slugify(text: string, max = 60): string {
  const s = text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return cut.slice(0, cut.lastIndexOf("-") > 20 ? cut.lastIndexOf("-") : max).replace(/-+$/, "");
}

/** Studio story address: readable title + 4 id chars so similar titles stay distinct. */
export const storySlug = (s: Pick<Story, "id" | "title">) => `${slugify(s.title, 70) || "story"}-${s.id.replace(/-/g, "").slice(0, 4)}`;
export const storyHref = (s: Pick<Story, "id" | "title">) => `/studio/story/${storySlug(s)}`;
export const findStory = <T extends Pick<Story, "id" | "title">>(stories: T[], param: string) =>
  stories.find((s) => storySlug(s) === param) ?? stories.find((s) => s.id === param);

/** Public post address. The slug is fixed at publish time so shared links never break. */
export const postSlug = (p: Pick<Post, "id" | "slug" | "headline">) => p.slug || slugify(p.headline ?? "") || p.id;
export const postHref = (p: Pick<Post, "id" | "slug" | "headline">) => `/takes/${postSlug(p)}`;
export const editHref = (p: Pick<Post, "id" | "slug" | "headline" | "platform">) => `/studio/posted/${p.platform === "site" ? postSlug(p) : p.id}`;
export const findPost = <T extends Pick<Post, "id" | "slug" | "headline" | "platform">>(posts: T[], param: string) =>
  posts.find((p) => p.platform === "site" && postSlug(p) === param) ?? posts.find((p) => p.id === param);

/** A slug not used by any other website post: "title", then "title-2", "title-3"… */
export function uniquePostSlug(headline: string, posts: Pick<Post, "id" | "slug" | "headline" | "platform">[], fallback: string): string {
  const base = slugify(headline) || fallback;
  const taken = new Set(posts.filter((p) => p.platform === "site").map((p) => postSlug(p)));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}
