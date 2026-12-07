import { readDB } from "@/lib/store";
import { appUrl } from "@/lib/x";
import { digest, newIssueUrl, NEWSLETTER_URL, newsletterEnabled, subscribeUrl, weeklyItems } from "@/lib/newsletter";
import { fmtDate } from "@/lib/time";
import { CopyIssue } from "./copy-issue";

/** The weekly Substack issue, assembled from the last 7 days of takes: copy it, paste it into Substack, send. */
export default async function NewsletterPage() {
  const db = await readDB();
  const items = weeklyItems(db.posts, db.stories, appUrl());
  const issue = digest(items);

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <div>
        <div className="label">Substack{newsletterEnabled() ? ` · ${NEWSLETTER_URL.replace("https://", "")}` : ""}</div>
        <h1 className="font-display text-3xl font-semibold">Newsletter</h1>
        <p className="text-ink2 text-sm mt-1">Your takes from the last 7 days, ready to paste into Substack as this week&apos;s issue.</p>
      </div>

      {!newsletterEnabled() && (
        <div className="rounded-2xl border border-dashed border-line p-4 text-sm flex flex-col gap-2">
          <p className="font-display font-semibold">Not connected yet</p>
          <p className="text-ink2">
            Create the Unwired Brain publication on substack.com, then send Claude its address (e.g. https://unwiredbrain.substack.com) or set
            <code className="font-mono mx-1">NEXT_PUBLIC_SUBSTACK_URL</code> in Vercel and redeploy. The signup box then appears on the website.
          </p>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-ink2">No takes in the last 7 days yet.</div>
      ) : (
        <section className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="label">Title</span>
            <p className="font-display text-lg font-semibold">{issue.title}</p>
          </div>
          <CopyIssue title={issue.title} html={issue.html} text={issue.text} />
          {newsletterEnabled() && (
            <p className="text-sm text-ink2">
              Then{" "}
              <a href={newIssueUrl()} target="_blank" rel="noopener noreferrer" className="underline">open a new post in Substack ↗</a>, paste, and send it.
            </p>
          )}
          <div className="border-t border-line pt-4 flex flex-col gap-4" aria-label="Issue preview">
            <span className="label">Preview · {items.length} {items.length === 1 ? "take" : "takes"}</span>
            {items.map((i) => (
              <article key={i.url} className="flex flex-col gap-1">
                <span className="label normal-case tracking-normal">{fmtDate(i.date)}{i.source ? ` · ${i.source}` : ""}</span>
                <a href={i.url} target="_blank" rel="noopener noreferrer" className="font-display font-semibold hover:underline">{i.headline}</a>
                <p className="text-take">{i.comment}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {newsletterEnabled() && (
        <p className="text-xs text-ink3">
          Readers subscribe from the box on unwiredbrain.com, which opens <a href={subscribeUrl()} target="_blank" rel="noopener noreferrer" className="underline">your Substack subscribe page</a>.
        </p>
      )}
    </div>
  );
}
