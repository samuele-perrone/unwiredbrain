"use server";

import { revalidatePath, updateTag } from "next/cache";
import { NEWS_TAG } from "@/lib/news";
import { redirect } from "next/navigation";
import { ingest } from "@/lib/ingest";
import { newId, readDB, updateDB } from "@/lib/store";
import { fetchArticle } from "@/lib/article";
import { cleanComment, draftPosts } from "@/lib/ai";
import { appUrl, postToX } from "@/lib/x";
import { tweetIdFromUrl, xLength } from "@/lib/xlen";
import type { CleanResult, Drafts, TopicId } from "@/lib/types";
import { requireStudio } from "@/lib/guard";
import { postHref, storyHref, uniquePostSlug } from "@/lib/slug";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

export async function refreshFeed() {
  await requireStudio();
  await ingest();
  revalidatePath("/studio");
  updateTag(NEWS_TAG);
}

export async function skipStory(id: string) {
  await requireStudio();
  await updateDB((db) => {
    const s = db.stories.find((x) => x.id === id);
    if (s) s.status = "skipped";
  });
  revalidatePath("/studio");
}

export async function addStoryByUrl(formData: FormData) {
  await requireStudio();
  const url = String(formData.get("url") ?? "").trim();
  const topic = (String(formData.get("topic") ?? "world") as TopicId) || "world";
  if (!url) redirect("/studio/add?error=" + encodeURIComponent("Paste a link first."));
  let href: string;
  try {
    const a = await fetchArticle(url);
    href = await updateDB((db) => {
      const existing = db.stories.find((s) => s.url === a.url);
      if (existing) return storyHref(existing);
      const sid = newId();
      db.stories.push({
        id: sid,
        url: a.url,
        title: a.title,
        source: a.source,
        topic,
        summary: a.description,
        image: a.image,
        articleText: a.text,
        publishedAt: new Date().toISOString(),
        addedAt: new Date().toISOString(),
        status: "new",
      });
      return storyHref({ id: sid, title: a.title });
    });
  } catch (e) {
    redirect("/studio/add?error=" + encodeURIComponent(fail(e).error));
  }
  redirect(href);
}

/** Feed links from Google News don't expose the article, so let Sam paste the real link for better facts. */
export async function attachArticle(id: string, url: string): Promise<Result<{ title: string; chars: number }>> {
  try {
    await requireStudio();
    const a = await fetchArticle(url);
    if (a.text.length < 200) throw new Error("Couldn't read much text from that page (it may be paywalled). The headline and summary will be used.");
    await updateDB((db) => {
      const s = db.stories.find((x) => x.id === id);
      if (!s) throw new Error("Story not found.");
      s.url = a.url;
      s.articleText = a.text;
      if (a.image) s.image = a.image;
      if (a.description) s.summary = a.description;
    });
    revalidatePath("/studio/story/[slug]", "page");
    return { ok: true, data: { title: a.title, chars: a.text.length } };
  } catch (e) {
    return fail(e);
  }
}

export async function cleanAction(id: string, comment: string): Promise<Result<CleanResult>> {
  try {
    await requireStudio();
    const { stories } = await readDB();
    const story = stories.find((s) => s.id === id);
    if (!story) throw new Error("Story not found.");
    if (!comment.trim()) throw new Error("Write your comment first.");
    const clean = await cleanComment(story, comment);
    await updateDB((db) => {
      const s = db.stories.find((x) => x.id === id);
      if (s) Object.assign(s, { comment, clean, status: s.status === "posted" ? "posted" : "commented" });
    });
    return { ok: true, data: clean };
  } catch (e) {
    return fail(e);
  }
}

export async function draftAction(id: string, comment: string, quoteUrl: string): Promise<Result<Drafts>> {
  try {
    await requireStudio();
    const db0 = await readDB();
    const story = db0.stories.find((s) => s.id === id);
    if (!story) throw new Error("Story not found.");
    if (!comment.trim()) throw new Error("Write your comment first.");
    const drafts = await draftPosts(story, comment, Boolean(tweetIdFromUrl(quoteUrl)), db0.voice);
    await updateDB((db) => {
      const s = db.stories.find((x) => x.id === id);
      if (s) Object.assign(s, { comment, drafts, quoteUrl, status: s.status === "posted" ? "posted" : "commented" });
    });
    return { ok: true, data: drafts };
  } catch (e) {
    return fail(e);
  }
}

export interface PublishInput {
  comment: string;
  xText: string;
  siteHeadline: string;
  siteBody: string;
  quoteUrl: string;
  toX: boolean;
  toSite: boolean;
  /** ISO time to publish the website post. Missing or in the past = now. */
  publishAt?: string;
  /** When scheduled: the X post to offer for sharing (via the X app) once the website post is live. */
  xShare?: { text: string; link: "site" | "article" | "quote" };
}

export interface PublishOutcome {
  xUrl?: string;
  siteUrl?: string;
  cardUrl?: string;
  xError?: string;
  scheduledFor?: string;
}

export async function publishAction(id: string, input: PublishInput): Promise<Result<PublishOutcome>> {
  try {
    await requireStudio();
    const { stories } = await readDB();
    const story = stories.find((s) => s.id === id);
    if (!story) throw new Error("Story not found.");
    if (!input.toX && !input.toSite) throw new Error("Pick at least one place to post.");
    const quoteId = tweetIdFromUrl(input.quoteUrl);
    if (input.quoteUrl.trim() && !quoteId) throw new Error("That doesn't look like a link to an X post (x.com/name/status/123…).");
    const xText = quoteId ? input.xText.trim() : `${input.xText.trim()}\n\n${story.url}`;
    if (input.toX && xLength(xText) > 280) throw new Error(`The X post is ${xLength(xText)} characters with the link. Trim it to 280.`);

    const out: PublishOutcome = {};
    const now = new Date().toISOString();
    const scheduled = Boolean(input.publishAt && Date.parse(input.publishAt) > Date.now() + 30_000);
    if (input.publishAt && isNaN(Date.parse(input.publishAt))) throw new Error("That date and time isn't valid.");
    if (scheduled && !input.toSite) throw new Error("Scheduling needs the website post ticked. X is offered to share when it goes live.");
    if (scheduled && input.toX) throw new Error("Direct X posting can't be scheduled. Use “Open in X app” and you'll get a share reminder.");

    // Website first: it can't fail for outside reasons, and an X problem must not block it.
    if (input.toSite) {
      const site = await updateDB((db) => {
        // A double tap shouldn't publish twice: reuse an identical post from the last 2 minutes.
        const recent = db.posts.find(
          (p) => p.platform === "site" && p.storyId === id && p.comment.trim() === input.comment.trim() && Date.now() - Date.parse(p.postedAt) < 120_000,
        );
        if (recent) return { href: postHref(recent), id: recent.id };
        const postId = newId();
        const slug = uniquePostSlug(input.siteHeadline.trim() || story.title, db.posts, postId);
        const share = scheduled && input.xShare?.text.trim() ? input.xShare : undefined;
        const shareText = !share
          ? undefined
          : share.link === "quote"
            ? `${share.text.trim()} ${input.quoteUrl.trim()}`
            : `${share.text.trim()}\n\n${share.link === "site" ? `${appUrl()}/takes/${slug}` : story.url}`;
        db.posts.push({
          id: postId,
          storyId: id,
          platform: "site",
          slug,
          headline: input.siteHeadline.trim() || story.title,
          text: input.siteBody.trim(),
          comment: input.comment.trim(),
          postedAt: now,
          ...(scheduled ? { publishAt: new Date(input.publishAt!).toISOString() } : {}),
          ...(shareText ? { xShare: { text: shareText } } : {}),
        });
        if (scheduled) out.scheduledFor = new Date(input.publishAt!).toISOString();
        db.voice.push({ comment: input.comment, platform: "site", final: `${input.siteHeadline}\n${input.siteBody}`, savedAt: now });
        return { href: `/takes/${slug}`, id: postId };
      });
      out.siteUrl = site.href;
      out.cardUrl = `/api/card/${site.id}`;
    }

    if (input.toX) {
      try {
        const posted = await postToX(xText, quoteId);
        out.xUrl = posted.url;
        await updateDB((db) => {
          db.posts.push({ id: newId(), storyId: id, platform: "x", text: xText, comment: input.comment, externalId: posted.id, externalUrl: posted.url, postedAt: now });
          db.voice.push({ comment: input.comment, platform: "x", final: input.xText.trim(), savedAt: now });
        });
      } catch (e) {
        out.xError = fail(e).error;
      }
    }

    if (out.siteUrl || out.xUrl) {
      await updateDB((db) => {
        const s = db.stories.find((x) => x.id === id);
        if (s) Object.assign(s, { status: "posted", comment: input.comment, quoteUrl: input.quoteUrl });
      });
    }
    revalidatePath("/");
    updateTag(NEWS_TAG); // takes show in the public feed straight away
    revalidatePath("/studio");
    revalidatePath("/studio/posted");
    if (!out.siteUrl && !out.xUrl) return { ok: false, error: out.xError ?? "Nothing was posted." };
    return { ok: true, data: out };
  } catch (e) {
    return fail(e);
  }
}

/** Sam posted through X's own compose screen (free, no API). Record it so it counts and trains the voice. */
export async function recordManualX(id: string, comment: string, xText: string, fullText: string): Promise<Result<null>> {
  try {
    await requireStudio();
    const now = new Date().toISOString();
    await updateDB((db) => {
      db.posts.push({ id: newId(), storyId: id, platform: "x", text: fullText, comment, postedAt: now });
      db.voice.push({ comment, platform: "x", final: xText.trim(), savedAt: now });
      const s = db.stories.find((x) => x.id === id);
      if (s) Object.assign(s, { status: "posted", comment });
    });
    revalidatePath("/studio");
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function disconnectX() {
  await requireStudio();
  await updateDB((db) => {
    delete db.x;
  });
  revalidatePath("/studio/settings");
}

/**
 * Delete a post. Website posts disappear from the site; for X posts only the record is removed
 * (the post on X itself stays). The matching voice example goes too, so duplicates don't skew drafts.
 */
export async function deletePost(postId: string): Promise<Result<null>> {
  try {
    await requireStudio();
    await updateDB((db) => {
      const post = db.posts.find((p) => p.id === postId);
      if (!post) throw new Error("Post not found.");
      db.posts = db.posts.filter((p) => p.id !== postId);
      const v = db.voice.findIndex((e) => e.platform === post.platform && e.comment.trim() === post.comment.trim());
      if (v >= 0) db.voice.splice(v, 1);
      if (!db.posts.some((p) => p.storyId === post.storyId)) {
        const s = db.stories.find((x) => x.id === post.storyId);
        if (s && s.status === "posted") s.status = "commented";
      }
    });
    revalidatePath("/");
    updateTag(NEWS_TAG); // takes show in the public feed straight away
    revalidatePath("/takes/[slug]", "page");
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export interface PostEdit {
  headline: string;
  comment: string;
  text: string;
  /** undefined = unchanged, null = publish now, ISO string = (re)schedule */
  publishAt?: string | null;
}

/** Edit a website post. The matching voice example is updated too, so drafts learn from the corrected version. */
export async function updatePost(postId: string, edit: PostEdit): Promise<Result<null>> {
  try {
    await requireStudio();
    const comment = edit.comment.trim();
    if (!comment) throw new Error("Your comment can't be empty.");
    await updateDB((db) => {
      const post = db.posts.find((p) => p.id === postId);
      if (!post) throw new Error("Post not found.");
      if (post.platform !== "site") throw new Error("Only website posts can be edited. X doesn't allow editing through this app.");
      const voice = db.voice.find((e) => e.platform === "site" && e.comment.trim() === post.comment.trim());
      post.headline = edit.headline.trim() || post.headline;
      post.comment = comment;
      post.text = edit.text.trim();
      post.editedAt = new Date().toISOString();
      if (edit.publishAt === null) delete post.publishAt;
      else if (edit.publishAt) {
        if (isNaN(Date.parse(edit.publishAt))) throw new Error("That date and time isn't valid.");
        if (Date.parse(edit.publishAt) > Date.now()) post.publishAt = new Date(edit.publishAt).toISOString();
        else delete post.publishAt;
      }
      if (voice) {
        voice.comment = comment;
        voice.final = `${post.headline}\n${post.text}`;
      }
      const story = db.stories.find((s) => s.id === post.storyId);
      if (story) story.comment = comment;
    });
    revalidatePath("/");
    updateTag(NEWS_TAG); // takes show in the public feed straight away
    revalidatePath("/takes/[slug]", "page");
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

/** Sam shared a scheduled post's X text through the X app: record it and stop reminding. */
export async function markShared(postId: string): Promise<Result<null>> {
  try {
    await requireStudio();
    await updateDB((db) => {
      const post = db.posts.find((p) => p.id === postId);
      if (!post?.xShare) throw new Error("Nothing to share for this post.");
      post.xShare.done = true;
      const now = new Date().toISOString();
      db.posts.push({ id: newId(), storyId: post.storyId, platform: "x", text: post.xShare.text, comment: post.comment, postedAt: now });
      db.voice.push({ comment: post.comment, platform: "x", final: post.xShare.text.replace(/\s*https?:\/\/\S+\s*$/, "").trim(), savedAt: now });
    });
    revalidatePath("/studio");
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

/** Skip the X share for a scheduled post without recording an X post. */
export async function dismissShare(postId: string): Promise<Result<null>> {
  try {
    await requireStudio();
    await updateDB((db) => {
      const post = db.posts.find((p) => p.id === postId);
      if (post) delete post.xShare;
    });
    revalidatePath("/studio");
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export interface ChannelShareInput {
  facebook?: { message: string };
  instagram?: { caption: string };
}

export interface ChannelShareResult {
  facebook?: { url?: string; error?: string };
  instagram?: { url?: string; error?: string };
}

/** Post an already-published website take to the connected Facebook Page and/or Instagram account. */
export async function shareToChannels(postId: string, input: ChannelShareInput): Promise<Result<ChannelShareResult>> {
  try {
    await requireStudio();
    const { postToFacebook, postToInstagram } = await import("@/lib/meta");
    const db0 = await readDB();
    const post = db0.posts.find((p) => p.id === postId && p.platform === "site");
    if (!post) throw new Error("Post not found.");
    const link = `${appUrl()}${postHref(post)}`;
    const out: ChannelShareResult = {};
    const record = (platform: "facebook" | "instagram", text: string, r: { id: string; url: string }) =>
      updateDB((db) => {
        const now = new Date().toISOString();
        db.posts.push({ id: newId(), storyId: post.storyId, platform, text, comment: post.comment, externalId: r.id, externalUrl: r.url, postedAt: now, sharedFrom: post.id });
        db.voice.push({ comment: post.comment, platform, final: text, savedAt: now });
      });

    if (input.facebook) {
      try {
        const r = await postToFacebook(input.facebook.message.trim(), link);
        await record("facebook", input.facebook.message.trim(), r);
        out.facebook = { url: r.url };
      } catch (e) {
        out.facebook = { error: fail(e).error };
      }
    }
    if (input.instagram) {
      try {
        const r = await postToInstagram(`${appUrl()}/api/card/${post.id}?type=jpg&v=${Date.parse(post.editedAt ?? post.postedAt)}`, input.instagram.caption.trim());
        await record("instagram", input.instagram.caption.trim(), r);
        out.instagram = { url: r.url };
      } catch (e) {
        out.instagram = { error: fail(e).error };
      }
    }
    revalidatePath("/studio/posted");
    return { ok: true, data: out };
  } catch (e) {
    return fail(e);
  }
}

/** Sam shared a take by hand on X, Facebook or Instagram: record it against the website post so the share page shows it. */
export async function recordShare(postId: string, platform: "x" | "facebook" | "instagram", text: string): Promise<Result<null>> {
  try {
    await requireStudio();
    await updateDB((db) => {
      const post = db.posts.find((p) => p.id === postId);
      if (!post) throw new Error("Post not found.");
      const now = new Date().toISOString();
      db.posts.push({ id: newId(), storyId: post.storyId, platform, text, comment: post.comment, postedAt: now, sharedFrom: post.id });
      if (text.trim()) db.voice.push({ comment: post.comment, platform, final: text.replace(/\s*https?:\/\/\S+\s*$/, "").trim(), savedAt: now });
    });
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

/** Sam posted a take on X through the X app (free path): record it against the website post. */
export async function recordXFromPost(postId: string, text: string): Promise<Result<null>> {
  try {
    await requireStudio();
    await updateDB((db) => {
      const post = db.posts.find((p) => p.id === postId);
      if (!post) throw new Error("Post not found.");
      const now = new Date().toISOString();
      db.posts.push({ id: newId(), storyId: post.storyId, platform: "x", text, comment: post.comment, postedAt: now, sharedFrom: post.id });
      db.voice.push({ comment: post.comment, platform: "x", final: text.replace(/\s*https?:\/\/\S+\s*$/, "").trim(), savedAt: now });
    });
    revalidatePath("/studio/posted");
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function disconnectMeta() {
  await requireStudio();
  await updateDB((db) => {
    delete db.meta;
  });
  revalidatePath("/studio/settings");
}
