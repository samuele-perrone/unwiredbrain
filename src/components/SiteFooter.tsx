import Link from "next/link";
import Script from "next/script";
import { ADSENSE_CLIENT, GA_ID, adsEnabled, consentDefaultsScript, consentNeeded, gaEnabled } from "@/lib/ads";
import { GoogleAnalytics } from "./GoogleAnalytics";
import { ConsentBanner, CookieSettingsLink } from "./Consent";
import { newsletterEnabled, subscribeUrl } from "@/lib/newsletter";
import { SocialLinks } from "./SocialLinks";

/** Public-site footer. Also hosts the (opt-in) ad setup so ads never load in the private studio. */
export function SiteFooter() {
  const ads = adsEnabled();
  const ga = gaEnabled();
  const consent = consentNeeded();
  return (
    <>
      <footer className="border-t border-line py-6 px-4">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <span className="label">Unwired Brain · The news that matters, plus one honest take.</span>
          <span className="flex flex-wrap items-center gap-4 text-ink2">
            <SocialLinks />
            {newsletterEnabled() && (
              <a href={subscribeUrl()} target="_blank" rel="noopener noreferrer" className="label hover:text-ink">Newsletter ↗</a>
            )}
            <Link href="/publishers" className="label hover:text-ink">For publishers</Link>
            <Link href="/privacy" className="label hover:text-ink">Privacy</Link>
            <Link href="/studio" className="label hover:text-ink">Studio</Link>
            {consent && <CookieSettingsLink />}
          </span>
        </div>
      </footer>
      {consent && <script dangerouslySetInnerHTML={{ __html: consentDefaultsScript }} />}
      {ads && (
        <Script
          id="adsense"
          async
          strategy="afterInteractive"
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
        />
      )}
      {ga && <GoogleAnalytics id={GA_ID} />}
      {consent && <ConsentBanner ads={ads} analytics={ga} />}
    </>
  );
}
