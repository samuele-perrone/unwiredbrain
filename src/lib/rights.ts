/**
 * Publisher content rules for the public site (set 2026-12-15 so the site is safe to monetise). We show what
 * publishers syndicate in their feeds for exactly this use: the headline, a short teaser, the outlet's name and a
 * link to the full article on their site. We never copy articles.
 *
 * - Publishers' photos belong to them (or to agencies like Getty, Reuters, AP). They are NOT shown on public pages or
 *   in share cards unless UB_PUBLISHER_IMAGES=1 (only switch on with licences or publisher permission). The studio,
 *   which only Sam sees, still shows them.
 * - Teasers are cut to SUMMARY_MAX characters.
 * - OPTED_OUT: outlets that asked not to be listed (see /publishers). Their stories never appear publicly.
 */
export const publisherImages = () => process.env.UB_PUBLISHER_IMAGES === "1";

/** The image to show on a public page or share card: none unless publisher images are allowed. */
export const publicImage = (src?: string) => (publisherImages() ? src : undefined);

export const SUMMARY_MAX = 200;

export function teaser(text: string, max = SUMMARY_MAX): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : max).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** Outlet names exactly as shown on the site (e.g. "The Verge"). */
export const OPTED_OUT: string[] = [];
export const isOptedOut = (source: string) => OPTED_OUT.some((o) => o.toLowerCase() === source.toLowerCase());
