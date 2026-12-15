import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FeedCard } from "@/components/feed/FeedCard";
import { ViewTracker } from "@/components/feed/ViewTracker";
import { GoogleButton } from "@/components/feed/Account";
import { getViewer } from "@/lib/viewer";
import { likeCounts } from "@/lib/social";
import { signInEnabled } from "@/lib/google";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { title: "Starred", robots: { index: false } };

export default function StarredPage() {
  return (
    <div className="flex-1 flex flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[620px] px-4 py-6 flex-1 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-semibold">Starred</h1>
          <Link href="/" className="text-sm text-ink2 underline underline-offset-4">Back to the feed</Link>
        </div>
        <Suspense fallback={<p className="text-ink2">Loading…</p>}>
          <Starred />
        </Suspense>
      </main>
      <SiteFooter />
      <ViewTracker />
    </div>
  );
}

async function Starred() {
  const viewer = await getViewer();
  const starred = viewer.reactions.filter((r) => r.starred);
  const likes = await likeCounts(starred.map((r) => r.itemId)).catch(() => new Map<string, number>());
  return (
    <>
      {!viewer.user && signInEnabled() && (
        <div className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
          <p className="text-sm text-ink2">Your stars are saved on this device. Sign in to keep them on every device.</p>
          <GoogleButton next="/starred" />
        </div>
      )}
      {starred.length === 0 ? (
        <p className="py-12 text-center text-ink2">Nothing starred yet. Tap <span className="font-display font-medium">Star</span> on a story to keep it here; the feed then shows more stories like it first.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {starred.map((r) => (
            <li key={r.itemId}>
              <FeedCard item={{ coverage: 0, ...r.item }} state={{ vote: r.vote, starred: true }} likes={likes.get(r.itemId) ?? 0} siteUrl={SITE_URL} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
