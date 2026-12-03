"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dismissShare, markShared } from "../actions";
import { intentUrl } from "@/lib/xlen";

export interface DueShare {
  postId: string;
  headline: string;
  comment: string;
  text: string;
}

/** Scheduled website posts that are now live: one tap opens X with the post ready, then "Done" records it. */
export function DueShares({ items }: { items: DueShare[] }) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!items.length) return null;

  const act = (fn: () => Promise<{ ok: boolean }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <section className="rounded-2xl border border-take bg-takewash p-4 flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">Ready to share on X</h2>
      <p className="text-sm text-ink2 -mt-2">These scheduled posts are now live on your website.</p>
      {items.map((it) => (
        <div key={it.postId} className="rounded-xl bg-paper border border-line p-3 flex flex-col gap-2">
          <span className="font-display font-semibold">{it.headline}</span>
          <p className="text-sm text-ink2 whitespace-pre-line line-clamp-4">{it.text}</p>
          <div className="flex flex-wrap gap-2">
            <button
              className="btn btn-red"
              onClick={() => {
                window.open(intentUrl(it.text), "_blank", "noopener");
                setOpened((o) => ({ ...o, [it.postId]: true }));
              }}
            >
              Share on X
            </button>
            {opened[it.postId] && (
              <button className="btn" disabled={pending} onClick={() => act(() => markShared(it.postId))}>
                Done, I posted it
              </button>
            )}
            <button className="btn btn-ghost" disabled={pending} onClick={() => act(() => dismissShare(it.postId))}>
              Skip
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
