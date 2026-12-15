/**
 * Named events for Google Analytics (like, dislike, star, read_article…). A no-op until GA is set up and the visitor
 * has accepted cookies; our own counts for Studio → Insights don't depend on it.
 */
export function track(name: string, params: Record<string, string | number> = {}) {
  if (typeof window === "undefined" || !document.getElementById("ga4")) return;
  window.gtag?.("event", name, params);
}
