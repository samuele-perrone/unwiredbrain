import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { readDB } from "@/lib/store";
import { topicById } from "@/lib/topics";
import { fmtDate } from "@/lib/time";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { StoryImage } from "@/components/StoryImage";
import { publicImage } from "@/lib/rights";
import { isLive } from "@/lib/posts";
import { findPost, postHref } from "@/lib/slug";
import { ShareMenu } from "@/components/ShareMenu";
import { appUrl } from "@/lib/x";
import { SITE_NAME, SITE_URL } from "@/lib/site";

async function load(slug: string) {
  const db = await readDB();
  const found = findPost(db.posts, slug);
  const post = found && found.platform === "site" && isLive(found) ? found : undefined;
  return post ? { post, story: db.stories.find((s) => s.id === post.storyId) } : null;
}

export async function generateMetadata({ params }: PageProps<"/takes/[slug]">): Promise<Metadata> {
  const data = await load((await params).slug);
  if (!data) return { robots: { index: false } };
  const { post, story } = data;
  const href = postHref(post);
  const description = post.comment.length > 200 ? `${post.comment.slice(0, 197)}…` : post.comment;
  return {
    title: post.headline,
    description,
    alternates: { canonical: href },
    openGraph: {
      type: "article",
      url: href,
      title: post.headline,
      description,
      siteName: SITE_NAME,
      publishedTime: post.publishAt ?? post.postedAt,
      modifiedTime: post.editedAt,
      section: story?.topic,
    },
    twitter: { card: "summary_large_image", title: post.headline, description },
  };
}

export default function PostPage({ params }: PageProps<"/takes/[slug]">) {
  return (
    <div className="flex-1 flex flex-col">
      <SiteHeader />
      <Suspense fallback={<p className="label mx-auto max-w-2xl w-full px-4 py-10">Loading…</p>}>
        <Post params={params} />
      </Suspense>
      <SiteFooter />
    </div>
  );
}

async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { post, story } = data;

  // Structured data so search engines understand this as an opinion piece about a news story.
  const url = `${SITE_URL}${postHref(post)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OpinionNewsArticle",
    headline: post.headline,
    description: post.comment,
    datePublished: post.publishAt ?? post.postedAt,
    dateModified: post.editedAt ?? post.publishAt ?? post.postedAt,
    url,
    mainEntityOfPage: url,
    image: [`${url}/opengraph-image`],
    author: { "@type": "Person", name: "Sam", url: SITE_URL },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}/apple-icon` } },
    ...(story ? { isBasedOn: story.url, citation: { "@type": "NewsArticle", headline: story.title, url: story.url, publisher: story.source } } : {}),
  };

  return (
      <main id="main" className="mx-auto w-full max-w-2xl px-4 py-10 flex flex-col gap-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <div className="label">{topicById(story?.topic ?? "world").label} · {fmtDate(post.publishAt ?? post.postedAt)}{post.editedAt ? ` · updated ${fmtDate(post.editedAt)}` : ""}</div>
        <h1 className="font-display text-3xl md:text-4xl font-medium leading-tight text-balance">{post.headline}</h1>
        <StoryImage src={publicImage(story?.image)} source={story?.source ?? ""} color={topicById(story?.topic ?? "world").color} className="aspect-[16/9] w-full" rounded="rounded-2xl" priority />
        <p className="font-display text-xl md:text-2xl leading-snug border-l-[3px] border-take pl-4 text-take">{post.comment}</p>
        <div className="flex justify-end">
          <ShareMenu url={`${appUrl()}${postHref(post)}`} headline={post.headline ?? ""} comment={post.comment} variant="full" />
        </div>
        {story && (
          <div className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-2">
            <span className="label">What happened</span>
            {post.text && <p className="text-ink2">{post.text}</p>}
            <a href={story.url} target="_blank" rel="noopener noreferrer" className="font-display font-medium hover:underline">
              {story.title} <span className="text-ink3 font-normal">· {story.source} ↗</span>
            </a>
          </div>
        )}
        <NewsletterSignup />
      </main>
  );
}
