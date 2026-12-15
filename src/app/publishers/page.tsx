import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CONTACT } from "@/lib/ads";

export const metadata: Metadata = {
  title: "For publishers",
  description: "How Unwired Brain lists publishers' news: headline, short teaser and a link to the full story on your site. How to opt out.",
};

export default function PublishersPage() {
  return (
    <div className="flex-1 flex flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-2xl px-4 py-10 flex-1">
        <article className="flex flex-col gap-5 leading-relaxed [&_h2]:font-display [&_h2]:font-semibold [&_h2]:text-xl [&_h2]:mt-4 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
          <h1 className="font-display text-3xl md:text-4xl font-semibold">For publishers</h1>
          <p>
            Unwired Brain helps readers find the latest news from reputable publishers and sends them to your site to read it. We read the public
            RSS feeds you publish for news readers and aggregators.
          </p>

          <h2>What we show</h2>
          <ul>
            <li>Your headline, your outlet&apos;s name and the time it was published.</li>
            <li>A short teaser (up to about 200 characters) taken from your feed&apos;s description.</li>
            <li>A clear link to the full story on your website, which opens your page. Every click goes to you.</li>
          </ul>

          <h2>What we don&apos;t do</h2>
          <ul>
            <li>We never copy or republish your articles, or put them behind our own paywall.</li>
            <li>We don&apos;t show your photos on our public pages or share images.</li>
            <li>We don&apos;t remove your ads or tracking: readers read the story on your site.</li>
          </ul>

          <h2>Opting out or changing how you appear</h2>
          <p>
            If you&apos;d rather not be listed, or want us to show something differently, tell us and we&apos;ll act within two working days.{" "}
            {CONTACT ? (
              <>Email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</>
            ) : (
              <>Message Unwired Brain on <a href="https://x.com/UnwiredBrain">X</a> or <a href="https://www.instagram.com/unwiredbrain">Instagram</a>.</>
            )}
          </p>

          <h2>Working together</h2>
          <p>
            We can share how many readers we send you each month, by topic. If you&apos;d like to partner (featured placement, newsletter mentions,
            syndication), get in touch the same way. See also our <Link href="/privacy">privacy policy</Link>.
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
