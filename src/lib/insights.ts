/**
 * Studio → Insights: turns raw counts (article opens, card views, searches) into the numbers that matter for
 * monetisation: daily reads, which topics and outlets readers open, what they search for. Pure, so unit tested.
 */

export interface EventRow {
  /** "YYYY-MM-DD" (UTC) */
  day: string;
  kind: "view" | "click" | "search";
  topic?: string | null;
  source?: string | null;
  /** Searches: the normalised query. */
  q?: string | null;
  n: number;
}

export interface Summary {
  daily: { day: string; reads: number; views: number }[];
  totals: { reads: number; views: number; searches: number };
  byTopic: { topic: string; reads: number; views: number }[];
  byOutlet: { source: string; reads: number; views: number }[];
  searches: { q: string; n: number }[];
}

const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10);

export function summarise(rows: EventRow[], days = 30, now = Date.now()): Summary {
  const since = dayOf(now - (days - 1) * 864e5);
  const inRange = rows.filter((r) => r.day >= since);
  const daily = Array.from({ length: days }, (_, i) => ({ day: dayOf(now - (days - 1 - i) * 864e5), reads: 0, views: 0 }));
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const topics = new Map<string, { topic: string; reads: number; views: number }>();
  const outlets = new Map<string, { source: string; reads: number; views: number }>();
  const searches = new Map<string, number>();
  const totals = { reads: 0, views: 0, searches: 0 };

  for (const r of inRange) {
    if (r.kind === "search") {
      totals.searches += r.n;
      if (r.q) searches.set(r.q, (searches.get(r.q) ?? 0) + r.n);
      continue;
    }
    const field = r.kind === "click" ? "reads" : "views";
    totals[field] += r.n;
    const d = byDay.get(r.day);
    if (d) d[field] += r.n;
    if (r.topic) {
      const t = topics.get(r.topic) ?? { topic: r.topic, reads: 0, views: 0 };
      t[field] += r.n;
      topics.set(r.topic, t);
    }
    if (r.source) {
      const o = outlets.get(r.source) ?? { source: r.source, reads: 0, views: 0 };
      o[field] += r.n;
      outlets.set(r.source, o);
    }
  }
  const byReads = <T extends { reads: number; views: number }>(a: T, b: T) => b.reads - a.reads || b.views - a.views;
  return {
    daily,
    totals,
    byTopic: [...topics.values()].sort(byReads),
    byOutlet: [...outlets.values()].sort(byReads).slice(0, 15),
    searches: [...searches].map(([q, n]) => ({ q, n })).sort((a, b) => b.n - a.n || a.q.localeCompare(b.q)).slice(0, 15),
  };
}

/** Search terms as stored: lowercase, single spaces, at most 60 characters. */
export const normQuery = (q: string) => q.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);

/** One CSV cell (quotes when needed; a leading = + - @ is neutralised so spreadsheets don't run it as a formula). */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (header: string[], rows: unknown[][]) => [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
