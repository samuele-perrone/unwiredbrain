import Link from "next/link";
import Script from "next/script";
import { ADSENSE_CLIENT, adsEnabled, consentDefaultsScript } from "@/lib/ads";
import { ConsentBanner, CookieSettingsLink } from "./Consent";
import { newsletterEnabled, subscribeUrl } from "@/lib/newsletter";
import { SocialLinks } from "./SocialLinks";

/** Public-site footer. Also hosts the (opt-in) ad setup so ads never load in the private studio. */
export function SiteFooter() {
  const ads = adsEnabled();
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
            <Link href="/privacy" className="label hover:text-ink">Privacy</Link>
            <Link href="/studio" className="label hover:text-ink">Studio</Link>
            {ads && <CookieSettingsLink />}
          </span>
        </div>
      </footer>
      {ads && (
        <>
          <script dangerouslySetInnerHTML={{ __html: consentDefaultsScript }} />
          <Script
            id="adsense"
            async
            strategy="afterInteractive"
            crossOrigin="anonymous"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          />
          <ConsentBanner />
        </>
      )}
    </>
  );
}
