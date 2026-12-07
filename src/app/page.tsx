import Link from "next/link";
import { Suspense } from "react";
import { readDB } from "@/lib/store";
import { topicById } from "@/lib/topics";
import { fmtDate } from "@/lib/time";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { StoryImage } from "@/components/StoryImage";
import { isLive } from "@/lib/posts";
import { postHref } from "@/lib/slug";
import { ShareMenu } from "@/components/ShareMenu";
import { appUrl } from "@/lib/x";
import { SITE_NAME, SITE_URL, SOCIALS, TAGLINE } from "@/lib/site";

export default function Home() {
  return (
    <div className="flex-1 flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              { "@type": "WebSite", name: SITE_NAME, url: SITE_URL, description: TAGLINE },
              { "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/apple-icon`, sameAs: SOCIALS },
            ],
          }),
        }}
      />
      <SiteHeader />
      <h1 className="sr-only">{`${SITE_NAME}: ${TAGLINE}`}</h1>
      <main id="main" className="mx-auto w-full max-w-5xl px-4 py-8 flex-1">
        <Suspense fallback={<p className="label">Loading…</p>}>
          <Feed />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Feed() {
  const db = await readDB();
  const posts = db.posts.filter((p) => p.platform === "site" && isLive(p)).sort((a, b) => (b.publishAt ?? b.postedAt).localeCompare(a.publishAt ?? a.postedAt));
  const story = (id: string) => db.stories.find((s) => s.id === id);
  const [lead, ...rest] = posts;

  if (!lead) {
    return (
      <div className="py-24 text-center flex flex-col gap-3 items-center">
        <p className="font-display text-2xl">Nothing here yet.</p>
        <p className="text-ink2">The first takes are on their way.</p>
      </div>
    );
  }

  const ls = story(lead.storyId);
  const abs = (href: string) => `${appUrl()}${href}`;
  const lt = topicById(ls?.topic ?? "world");

  return (
    <div className="grid gap-10 md:grid-cols-[1.5fr_1fr]">
      <article className="flex flex-col gap-4">
        <Link href={postHref(lead)} tabIndex={-1} aria-hidden="true">
          <StoryImage src={ls?.image} source={ls?.source ?? ""} color={lt.color} className="aspect-[16/9] w-full" rounded="rounded-2xl" priority />
        </Link>
        <div className="label">{lt.label} · {fmtDate(lead.publishAt ?? lead.postedAt)}</div>
        <Link href={postHref(lead)} className="font-display text-3xl md:text-4xl font-medium leading-tight hover:underline text-balance">{lead.headline}</Link>
        <p className="font-display text-xl md:text-2xl leading-snug border-l-[3px] border-take pl-4 text-take">{lead.comment}</p>
        {lead.text && <p className="text-ink2">{lead.text}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {ls && (
            <a href={ls.url} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">
              Source: {ls.source || "original article"} ↗
            </a>
          )}
          <ShareMenu url={abs(postHref(lead))} headline={lead.headline ?? ""} comment={lead.comment} variant="full" />
        </div>
      </article>
      <aside className="flex flex-col">
        <h2 className="font-display text-base font-medium mb-1">Latest takes</h2>
        {rest.length === 0 && <p className="text-sm text-ink3">More soon.</p>}
        {rest.map((p) => {
          const s = story(p.storyId);
          return (
            <div key={p.id} className="py-4 border-b border-line grid grid-cols-[88px_1fr] gap-3">
              <Link href={postHref(p)} tabIndex={-1} aria-hidden="true">
                <StoryImage src={s?.image} source={s?.source ?? ""} color={topicById(s?.topic ?? "world").color} className="aspect-square w-[88px]" rounded="rounded-lg" />
              </Link>
              <div className="flex flex-col gap-1 min-w-0">
                <Link href={postHref(p)} className="flex flex-col gap-1 group">
                  <span className="text-take line-clamp-3">{p.comment}</span>
                  <span className="font-display text-sm font-medium text-ink2 group-hover:underline line-clamp-2">{p.headline}</span>
                </Link>
                <div className="flex items-center justify-between gap-2">
                  <span className="label normal-case tracking-normal">{s?.source} · {fmtDate(p.publishAt ?? p.postedAt)}</span>
                  <ShareMenu url={abs(postHref(p))} headline={p.headline ?? ""} comment={p.comment} />
                </div>
              </div>
            </div>
          );
        })}
        <div className="mt-6">
          <NewsletterSignup compact />
        </div>
      </aside>
    </div>
  );
}
