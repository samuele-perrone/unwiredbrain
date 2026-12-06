/**
 * Manual sharing of a website take to Unwired Brain's own accounts. Nothing posts automatically: each button opens
 * the platform (or the phone's share sheet) with the text ready, and Sam posts it himself.
 */
import { SOCIALS } from "./site";
import { intentUrl, trimForX } from "./xlen";

export const ACCOUNTS = {
  x: { label: "X", handle: "@UnwiredBrain", profile: SOCIALS.find((u) => u.includes("x.com"))! },
  facebook: { label: "Facebook", handle: "Unwired Brain", profile: SOCIALS.find((u) => u.includes("facebook.com"))! },
  instagram: { label: "Instagram", handle: "@unwiredbrain", profile: SOCIALS.find((u) => u.includes("instagram.com"))! },
} as const;

export type SharePlatform = keyof typeof ACCOUNTS;

/** X compose screen with the comment and the take's link (X counts any link as 23 characters). */
export function xShareUrl(comment: string, takeUrl: string): string {
  return intentUrl(`${trimForX(comment, 255)}\n\n${takeUrl}`);
}

/** Facebook's share dialog for the take's link (it shows the share card; Facebook doesn't accept prefilled text). */
export function facebookShareUrl(takeUrl: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(takeUrl)}`;
}

/** Instagram has no web share link: post the square card with this caption (links aren't clickable there). */
export function instagramCaption(comment: string, headline: string, source: string): string {
  return `${comment.trim()}\n\n${headline.trim()}${source ? ` (via ${source})` : ""}\nFull story and source: link in bio.`;
}
