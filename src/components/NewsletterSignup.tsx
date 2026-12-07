import { newsletterEnabled, subscribeUrl } from "@/lib/newsletter";

/** "Get my takes by email": opens the Substack subscribe page. Renders nothing until the newsletter is set up. */
export function NewsletterSignup({ compact = false }: { compact?: boolean }) {
  if (!newsletterEnabled()) return null;
  return (
    <section aria-labelledby="newsletter-heading" className={`rounded-2xl border border-line bg-paper flex flex-col gap-3 ${compact ? "p-4" : "p-5"}`}>
      <div className="flex flex-col gap-1">
        <h2 id="newsletter-heading" className="font-display text-lg font-semibold">Get my takes by email</h2>
        <p className="text-sm text-ink2">One email a week: the stories that mattered and one honest opinion on each. Free, unsubscribe any time.</p>
      </div>
      <a href={subscribeUrl()} target="_blank" rel="noopener noreferrer" className="btn btn-red self-start">
        Subscribe on Substack ↗
      </a>
    </section>
  );
}
