import { connection } from "next/server";
import { audience, eventRows } from "@/lib/social";
import { summarise } from "@/lib/insights";
import { topicById } from "@/lib/topics";
import { adsEnabled, gaEnabled } from "@/lib/ads";
import { googleConfigured } from "@/lib/google";
import { newsletterEnabled } from "@/lib/newsletter";
import type { TopicId } from "@/lib/types";

/** Studio → Insights: the audience numbers for monetisation (readers, opt-ins, interests, reads, searches). */
export default async function InsightsPage() {
  await connection();
  const [rows, aud] = await Promise.all([eventRows(30), audience()]);
  const s = summarise(rows, 30);
  const label = (t: string) => topicById(t as TopicId).label;
  const max = Math.max(1, ...s.daily.map((d) => d.reads));
  const fmtDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const segments = new Map(aud.segments.map((x) => [x.topic, x]));
  const topicRows = [...new Set([...s.byTopic.map((t) => t.topic), ...aud.segments.map((x) => x.topic)])].map((t) => ({
    topic: t,
    reads: s.byTopic.find((x) => x.topic === t)?.reads ?? 0,
    views: s.byTopic.find((x) => x.topic === t)?.views ?? 0,
    readers: segments.get(t)?.readers ?? 0,
    partners: segments.get(t)?.partners ?? 0,
  }));

  const tiles = [
    { label: "Readers with an account", value: aud.accounts, note: `${aud.new30} new in 30 days, ${aud.new7} in 7` },
    { label: "Weekly roundup opt-ins", value: aud.roundup, note: "email leads" },
    { label: "Partner offer opt-ins", value: aud.partners, note: "can receive partner offers" },
    { label: "Article opens", value: s.totals.reads, note: "last 30 days (readers sent to publishers)" },
    { label: "Cards seen", value: s.totals.views, note: "last 30 days" },
    { label: "Searches", value: s.totals.searches, note: "last 30 days" },
    { label: "Stars", value: aud.stars, note: `${aud.likes} likes, ${aud.dislikes} dislikes` },
    { label: "Devices without an account", value: aud.devices, note: "that liked or starred something" },
  ];
  const setup = [
    { name: "Google sign-in", on: googleConfigured(), how: "GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET" },
    { name: "Google Analytics 4", on: gaEnabled(), how: "NEXT_PUBLIC_GA_ID (G-…)" },
    { name: "AdSense", on: adsEnabled(), how: "NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-…)" },
    { name: "Newsletter (Substack)", on: newsletterEnabled(), how: "NEXT_PUBLIC_SUBSTACK_URL" },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">Last 30 days · counted without cookies, once per reader per day</div>
          <h1 className="font-display text-3xl font-semibold">Insights</h1>
        </div>
        <a href="/studio/insights/leads.csv" className="btn btn-ghost" download>Download leads (CSV)</a>
      </div>

      <section aria-label="Key numbers" className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-1">
            <span className="text-sm text-ink2">{t.label}</span>
            <span className="font-display text-3xl font-semibold tabular-nums">{t.value.toLocaleString("en-GB")}</span>
            <span className="text-xs text-ink3">{t.note}</span>
          </div>
        ))}
      </section>

      <section aria-labelledby="daily-title" className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
        <h2 id="daily-title" className="font-display text-lg font-semibold">Article opens per day</h2>
        <div className="flex items-end gap-[2px] h-40" aria-hidden="true">
          {s.daily.map((d) => (
            <div key={d.day} className="group relative flex-1 h-full flex items-end">
              <div className="w-full rounded-t-[4px] bg-ink" style={{ height: `${(d.reads / max) * 100}%`, minHeight: d.reads ? 2 : 0 }} />
              <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-paper">
                {fmtDay(d.day)}: {d.reads} opens, {d.views} seen
              </span>
            </div>
          ))}
        </div>
        <div className="flex justify-between text-xs text-ink3" aria-hidden="true">
          <span>{fmtDay(s.daily[0].day)}</span>
          <span>{fmtDay(s.daily.at(-1)!.day)}</span>
        </div>
        <details>
          <summary className="text-sm text-ink2 cursor-pointer">Show as a table</summary>
          <table className="mt-2 w-full text-sm">
            <thead><tr className="text-left text-ink3"><th className="font-normal py-1">Day</th><th className="font-normal">Opens</th><th className="font-normal">Seen</th></tr></thead>
            <tbody>
              {s.daily.map((d) => (
                <tr key={d.day} className="border-t border-line"><td className="py-1">{fmtDay(d.day)}</td><td className="tabular-nums">{d.reads}</td><td className="tabular-nums">{d.views}</td></tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <div className="grid md:grid-cols-2 gap-4">
        <Table
          title="Interests by topic"
          note="Opens and cards seen (30 days); readers with an account who liked or starred the topic, and how many accept partner offers: the audience segments to pitch to sponsors."
          head={["Topic", "Opens", "Seen", "Readers", "Partner opt-in"]}
          rows={topicRows.map((t) => [label(t.topic), t.reads, t.views, t.readers, t.partners])}
        />
        <Table
          title="Outlets you send readers to"
          note="Article opens per publisher (30 days): referral traffic you can show publishers and partners."
          head={["Outlet", "Opens", "Seen"]}
          rows={s.byOutlet.map((o) => [o.source, o.reads, o.views])}
        />
        <Table title="Top searches" note="What readers look for (30 days): demand for topics and sources you don't cover yet." head={["Search", "Readers"]} rows={s.searches.map((x) => [x.q, x.n])} />
        <section aria-labelledby="setup-title" className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-2">
          <h2 id="setup-title" className="font-display text-lg font-semibold">Set up</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {setup.map((x) => (
              <li key={x.name} className="flex items-start justify-between gap-3">
                <span>{x.name}<span className="block text-xs text-ink3">{x.how}</span></span>
                <span className={`shrink-0 font-display font-medium ${x.on ? "text-ok" : "text-ink3"}`}>{x.on ? "✓ On" : "Off"}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Table({ title, note, head, rows }: { title: string; note: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <section aria-labelledby={`t-${title.replace(/\W+/g, "-")}`} className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-2 min-w-0">
      <h2 id={`t-${title.replace(/\W+/g, "-")}`} className="font-display text-lg font-semibold">{title}</h2>
      <p className="text-xs text-ink3">{note}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-ink2 py-4">Nothing yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink3">{head.map((h, i) => <th key={h} className={`font-normal py-1 ${i ? "text-right" : ""}`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={String(r[0])} className="border-t border-line">
                  {r.map((c, i) => <td key={i} className={`py-1.5 ${i ? "text-right tabular-nums" : "pr-2"}`}>{typeof c === "number" ? c.toLocaleString("en-GB") : c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
