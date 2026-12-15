import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { CONTACT, adsEnabled, gaEnabled } from "@/lib/ads";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Unwired Brain collects, why, and the choices you have.",
};

const UPDATED = "15 December 2026";

export default function PrivacyPage() {
  const ads = adsEnabled();
  const ga = gaEnabled();
  return (
    <div className="flex-1 flex flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-2xl px-4 py-10 flex-1">
        <article className="flex flex-col gap-5 leading-relaxed [&_h2]:font-display [&_h2]:font-semibold [&_h2]:text-xl [&_h2]:mt-4 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1">
          <div>
            <div className="label">Last updated {UPDATED}</div>
            <h1 className="font-display text-3xl md:text-4xl font-semibold mt-2">Privacy policy</h1>
          </div>
          <p>
            Unwired Brain (unwiredbrain.com) shows the latest news from trusted publishers, plus Sam&apos;s own short opinion on some stories.
            This page explains what information the site handles when you visit, and the choices you have. In short: you don&apos;t need an
            account to read the site, an account only keeps your preferences, and we don&apos;t sell personal data.
          </p>

          <h2>Who is responsible</h2>
          <p>
            The site is run by Sam, based in the United Kingdom, who is the data controller for this website.{" "}
            {CONTACT ? (
              <>You can reach him at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</>
            ) : (
              <>You can reach him through the Unwired Brain accounts on <a href="https://x.com/UnwiredBrain">X</a>, <a href="https://www.instagram.com/unwiredbrain">Instagram</a> or <a href="https://www.facebook.com/unwiredbrain.profile">Facebook</a>.</>
            )}
          </p>

          <h2>What we collect when you read the site</h2>
          <ul>
            <li>
              <strong>Visit statistics.</strong> We use Vercel Web Analytics to count page views, see which pages are popular, which sites send
              visitors (for example X or Google), and rough country and device type. It doesn&apos;t use cookies and doesn&apos;t identify you
              personally; data is aggregated.
            </li>
            <li>
              <strong>Server logs.</strong> Our hosting provider, Vercel, briefly processes technical data such as your IP address and browser type
              to deliver the site and protect it from abuse.
            </li>
            <li>
              <strong>Your theme choice.</strong> If you pick light or dark mode, that choice is saved in your own browser (local storage). It never
              leaves your device.
            </li>
            <li>
              <strong>Likes, dislikes and stars.</strong> When you like, dislike or star a story, we save that choice with a copy of the story&apos;s
              headline so we can order your feed. Without an account it&apos;s linked to a random ID in a cookie on your device (<code>ub_anon</code>),
              set only when you first tap one of those buttons.
            </li>
            <li>
              <strong>Reading and search counts.</strong> To rank the &ldquo;Most read&rdquo; list and understand which topics and outlets people
              read, we count when a story is opened or stays on screen, and which words are searched. Each count is stored with the story&apos;s
              topic and outlet (or the search words) and a one-way scrambled code (made from your connection, browser type and the date) so a
              person is only counted once a day. It can&apos;t be turned back into your address and no cookie is used. Counts are deleted after 90
              days.
            </li>
          </ul>

          {ga && (
            <>
              <h2>Google Analytics</h2>
              <p>
                If you accept cookies, we use Google Analytics to understand how the site is used (pages visited, stories opened, likes and stars,
                device and rough location). It sets cookies (<code>_ga</code>) and Google processes the data for us. If you say no, Google
                Analytics isn&apos;t loaded at all. Change your mind any time with <strong>Cookie settings</strong> in the footer. See{" "}
                <a href="https://policies.google.com/technologies/partner-sites">how Google uses this data</a>.
              </p>
            </>
          )}

          <h2>Accounts (Sign in with Google)</h2>
          <p>
            You can sign in with your Google account to choose the topics in your feed and keep your likes and stars on every device. Google tells
            us your name, email address, profile picture and a Google account ID; we don&apos;t get your password or anything else from your
            Google account. We keep these with your topics, likes and stars, and a cookie (<code>ub_user</code>) keeps you signed in for up to 90
            days. You can sign out at any time, and <strong>Your account → Delete account</strong> deletes all of it straight away.
          </p>

          <h2>Emails (only if you opt in)</h2>
          <p>
            Signed-in readers can choose, separately, to receive the <strong>weekly roundup</strong> and <strong>offers from our partners</strong>.
            Both are off unless you tick them; we record when you did. Partner offers are sent by Unwired Brain, and we never sell or give your
            email address to partners. We may use your favourite topics (from your likes and stars) to choose what to send you, and count readers
            per topic in anonymous totals when talking to sponsors. Untick either option in <strong>Your account → Emails</strong>, or use the
            unsubscribe link in any email.
          </p>

          <h2>Advertising and cookies</h2>
          {ads ? (
            <>
              <p>
                The site shows ads from Google AdSense to cover its costs. Google and its partners may use cookies and similar technologies to show
                ads, measure them, and, if you agree, personalise them based on your interests.
              </p>
              <ul>
                <li>When you first visit, a banner asks for your choice. Until you accept, ads are not personalised and ad cookies are not used for personalisation.</li>
                <li>You can change your mind at any time with <strong>Cookie settings</strong> in the footer of every page.</li>
                <li>
                  Learn how Google uses data from sites that use its services at{" "}
                  <a href="https://policies.google.com/technologies/partner-sites">policies.google.com/technologies/partner-sites</a>, and manage ad
                  personalisation at <a href="https://adssettings.google.com">adssettings.google.com</a>.
                </li>
              </ul>
            </>
          ) : (
            <p>
              The site doesn&apos;t show ads and doesn&apos;t set advertising or tracking cookies at the moment. If that changes (for example to
              show Google ads), this policy will be updated and you&apos;ll be asked for your consent before any non-essential cookies are used.
            </p>
          )}

          <h2>Links to other sites</h2>
          <p>
            Every post links to the original article on the publisher&apos;s website, and to our profiles on X, Instagram and Facebook. Those sites
            have their own privacy policies, which apply once you leave unwiredbrain.com. Article images shown here are loaded from the
            publishers&apos; servers.
          </p>

          <h2>Why we process data (legal bases)</h2>
          <ul>
            <li>Running the site securely and understanding overall traffic: our legitimate interest in operating and improving the website.</li>
            <li>Your account, likes, stars and topics: to provide the features you asked for (our agreement with you when you use them).</li>
            <li>Emails, partner offers and Google Analytics cookies: your consent, which you can withdraw at any time.</li>
            <li>Personalised advertising cookies (when ads are on): your consent, which you can withdraw at any time.</li>
          </ul>

          <h2>How long data is kept</h2>
          <p>
            Analytics data is kept in aggregate by Vercel according to its retention settings. Server logs are kept for a short period by Vercel.
            Choices saved in your browser stay until you clear them. Accounts and their likes, stars and topics are kept until you delete the
            account; likes and stars made without an account are kept for as long as the site runs, linked only to the random ID on your device.
            Reading and search counts are deleted after 90 days.
          </p>

          <h2>Your rights</h2>
          <p>
            Under UK and EU data protection law you can ask to access, correct or delete personal data we hold about you, object to processing, or
            withdraw consent. If you have an account you can delete it yourself at any time; for anything else, use the contact details above. You can also complain to the UK Information Commissioner&apos;s Office at <a href="https://ico.org.uk">ico.org.uk</a>.
          </p>

          <h2>Service providers</h2>
          <ul>
            <li>Vercel Inc. (hosting and cookieless visit statistics)</li>
            {ga && <li>Google (Google Analytics, only with your consent)</li>}
            <li>Neon (database for the site&apos;s content, accounts, likes and stars)</li>
            <li>Google (Sign in with Google, only if you use it)</li>
            {ads && <li>Google (AdSense advertising)</li>}
          </ul>

          <h2>Changes</h2>
          <p>We&apos;ll update this page if anything changes and show the new date at the top.</p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
