// Monetisation switches. Everything ad-related stays off until NEXT_PUBLIC_ADSENSE_CLIENT is set
// (e.g. "ca-pub-1234567890123456", from AdSense → Account → Account information).
export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() || "";
export const adsEnabled = () => /^ca-pub-\d{10,}$/.test(ADSENSE_CLIENT);
export const publisherId = () => ADSENSE_CLIENT.replace(/^ca-/, ""); // "pub-…" for ads.txt

/** Google Analytics 4 measurement ID ("G-XXXXXXXXXX", GA → Admin → Data streams). Off until set; loads only after consent. */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID?.trim() || "";
export const gaEnabled = () => /^G-[A-Z0-9]{6,}$/.test(GA_ID);
/** A cookie banner is needed once anything non-essential (ads or Google Analytics) is switched on. */
export const consentNeeded = () => adsEnabled() || gaEnabled();

export const CONSENT_KEY = "ub-consent"; // "granted" | "denied" in localStorage
export const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";

/**
 * Google Consent Mode v2 defaults: everything denied until the visitor chooses.
 * Runs before the AdSense script; re-applies a saved choice on later visits.
 */
export const consentDefaultsScript = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});
try{var c=localStorage.getItem('${CONSENT_KEY}');if(c==='granted')gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'})}catch(e){}`;
