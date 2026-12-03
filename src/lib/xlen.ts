// X counts every URL as 23 characters regardless of length.
export function xLength(text: string): number {
  return [...text.replace(/https?:\/\/\S+/g, "x".repeat(23))].length;
}

export function tweetIdFromUrl(url?: string): string | undefined {
  return url?.match(/(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/)?.[1];
}

/** Free alternative to the API: X's own compose screen (or the X app on a phone) with the text prefilled. */
export function intentUrl(fullText: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(fullText)}`;
}

/** Room for the comment next to a link on X (280 minus 23 for the link and 2 for the line break). */
export const X_TEXT_BUDGET = 280 - 23 - 2;

/**
 * Trim to whole sentences that fit (cuts, never rewords). Falls back to a word boundary + "…"
 * if even the first sentence is too long.
 */
export function fitForX(text: string, budget = X_TEXT_BUDGET): string {
  const sentences = text.trim().match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  let out = "";
  for (const s of sentences) {
    if ([...(out + s).trim()].length > budget) break;
    out += s;
  }
  out = out.trim();
  return out || trimForX(text, budget);
}

/** Trim at a word boundary with "…" (cuts, never rewords). */
export function trimForX(text: string, budget = X_TEXT_BUDGET): string {
  const t = text.trim();
  if ([...t].length <= budget) return t;
  const cut = t.slice(0, budget - 1);
  const space = cut.lastIndexOf(" ");
  return (space > budget / 2 ? cut.slice(0, space) : cut).trim() + "…";
}
