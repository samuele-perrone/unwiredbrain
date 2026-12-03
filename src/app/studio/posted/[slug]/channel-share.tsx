"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { recordXFromPost, shareToChannels } from "../../actions";
import { intentUrl, trimForX as fitX, xLength } from "@/lib/xlen";

export interface PastShare {
  platform: "x" | "facebook" | "instagram";
  url?: string;
  ago: string;
}

interface Props {
  postId: string;
  shareUrl: string;
  cardUrl: string;
  headline: string;
  comment: string;
  source: string;
  meta: { pageName: string; igUsername?: string } | null;
  past: PastShare[];
}

const LABEL = { x: "X", facebook: "Facebook", instagram: "Instagram" } as const;

function Past({ items }: { items: PastShare[] }) {
  if (!items.length) return null;
  return (
    <span className="font-mono text-xs text-ok">
      shared {items[0].ago}
      {items[0].url && (
        <a href={items[0].url} target="_blank" rel="noopener noreferrer" className="ml-1 underline">
          open ↗
        </a>
      )}
    </span>
  );
}

/** Share an already-published take to Sam's connected accounts, with per-platform text. */
export function ChannelShare({ postId, shareUrl, cardUrl, headline, comment, source, meta, past }: Props) {
  const [fb, setFb] = useState(comment);
  const [ig, setIg] = useState(`${comment}\n\n${headline}${source ? ` (via ${source})` : ""}\nFull story and source: link in bio.`);
  const [x, setX] = useState(fitX(comment));
  const [pick, setPick] = useState({ facebook: Boolean(meta), instagram: Boolean(meta?.igUsername) });
  const [xOpened, setXOpened] = useState(false);
  const [result, setResult] = useState<{ platform: string; ok: boolean; text: string; url?: string }[]>([]);
  const [pending, start] = useTransition();
  const router = useRouter();

  const xFull = `${x.trim()}\n\n${shareUrl}`;
  const xTooLong = xLength(xFull) > 280;
  const done = (p: PastShare["platform"]) => past.filter((s) => s.platform === p);

  const postMeta = () =>
    start(async () => {
      const r = await shareToChannels(postId, {
        ...(pick.facebook ? { facebook: { message: fb } } : {}),
        ...(pick.instagram ? { instagram: { caption: ig } } : {}),
      });
      if (!r.ok) return setResult([{ platform: "", ok: false, text: r.error }]);
      const rows: typeof result = [];
      for (const p of ["facebook", "instagram"] as const) {
        const v = r.data[p];
        if (!v) continue;
        rows.push(v.url ? { platform: p, ok: true, text: `Posted to ${LABEL[p]}.`, url: v.url } : { platform: p, ok: false, text: `${LABEL[p]}: ${v.error}` });
      }
      setResult(rows);
      router.refresh();
    });

  return (
    <section id="share" className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-5">
      <div>
        <h2 className="font-display text-lg font-semibold">Share to your accounts</h2>
        <p className="text-sm text-ink2">Each platform gets its own text. Facebook and Instagram post directly; X opens with your post ready.</p>
      </div>

      {!meta && (
        <p className="rounded-xl bg-wash p-3 text-sm">
          Facebook and Instagram aren&apos;t connected. <Link href="/studio/settings" className="underline">Connect them in Settings</Link>.
        </p>
      )}

      {/* Facebook */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-display font-semibold">
            <input type="checkbox" className="w-4 h-4 accent-[var(--ink)]" checked={pick.facebook} disabled={!meta} onChange={(e) => setPick((p) => ({ ...p, facebook: e.target.checked }))} />
            Facebook {meta && <span className="font-mono text-xs font-normal text-ink3">{meta.pageName}</span>}
          </label>
          <Past items={done("facebook")} />
        </div>
        <textarea aria-label="Facebook post" className="field min-h-20 text-sm" value={fb} onChange={(e) => setFb(e.target.value)} disabled={!meta} />
        <p className="text-xs text-ink3">The link to your take is attached, so Facebook shows your share card.</p>
      </div>

      {/* Instagram */}
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-display font-semibold">
            <input
              type="checkbox"
              className="w-4 h-4 accent-[var(--ink)]"
              checked={pick.instagram}
              disabled={!meta?.igUsername}
              onChange={(e) => setPick((p) => ({ ...p, instagram: e.target.checked }))}
            />
            Instagram {meta?.igUsername && <span className="font-mono text-xs font-normal text-ink3">@{meta.igUsername}</span>}
          </label>
          <Past items={done("instagram")} />
        </div>
        <div className="grid grid-cols-[96px_1fr] gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cardUrl} alt="Square share card that will be posted" className="aspect-square w-24 rounded-lg border border-line object-cover" />
          <textarea aria-label="Instagram caption" className="field min-h-24 text-sm" value={ig} onChange={(e) => setIg(e.target.value)} disabled={!meta?.igUsername} />
        </div>
        {meta && !meta.igUsername && <p className="text-xs text-warn">No Instagram account is linked to the Facebook Page yet.</p>}
      </div>

      {meta && (pick.facebook || pick.instagram) && (
        <button className="btn self-start" onClick={postMeta} disabled={pending}>
          {pending ? "Posting…" : `Post to ${[pick.facebook && "Facebook", pick.instagram && "Instagram"].filter(Boolean).join(" + ")}`}
        </button>
      )}

      {result.length > 0 && (
        <div className="flex flex-col gap-1 text-sm" role="status">
          {result.map((r, i) => (
            <p key={i} className={r.ok ? "text-ok" : "text-take"}>
              {r.text}
              {r.url && (
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="ml-2 underline">
                  Open ↗
                </a>
              )}
            </p>
          ))}
        </div>
      )}

      {/* X */}
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-semibold">X</span>
          <span className="flex items-center gap-3">
            <Past items={done("x")} />
            <span className={`font-mono text-xs ${xTooLong ? "text-take" : "text-ink3"}`}>{xLength(xFull)}/280</span>
          </span>
        </div>
        <textarea aria-label="X post" className="field min-h-20 text-sm" value={x} onChange={(e) => setX(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-red"
            disabled={xTooLong}
            onClick={() => {
              window.open(intentUrl(xFull), "_blank", "noopener");
              setXOpened(true);
            }}
          >
            Open in X
          </button>
          {xOpened && (
            <button
              className="btn"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await recordXFromPost(postId, xFull);
                  setXOpened(false);
                  router.refresh();
                })
              }
            >
              Done, I posted it
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
