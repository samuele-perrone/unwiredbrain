"use client";

import Link from "next/link";
import { useState } from "react";
import { StoryImage } from "@/components/StoryImage";

export interface PickItem {
  id: string;
  href: string;
  slug: string;
  title: string;
  summary?: string;
  source: string;
  ago: string;
  image?: string;
  topic: string;
  color: string;
}

/** Link that opens the first picked story and carries the rest as a queue (`?queue=slug,slug`). */
export function writeHref(picked: PickItem[]): string {
  const [first, ...rest] = picked;
  return rest.length ? `${first.href}?queue=${rest.map((p) => p.slug).join(",")}` : first.href;
}

/** The news list: tap a story to write about it, or tick several and write about them one after another. */
export function NewsPicker({ items }: { items: PickItem[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const chosen = picked.map((id) => items.find((i) => i.id === id)!).filter(Boolean);

  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map((s) => {
          const on = picked.includes(s.id);
          return (
            <li
              key={s.id}
              className={`rounded-2xl border bg-paper overflow-hidden flex flex-col shadow-[0_10px_24px_-20px_rgba(0,0,0,.45)] ${on ? "border-ink ring-2 ring-ink" : "border-line"}`}
            >
              <Link href={s.href} tabIndex={-1} aria-hidden="true">
                <StoryImage src={s.image} source={s.source} color={s.color} rounded="" className="aspect-[16/9] w-full" />
              </Link>
              <div className="p-4 flex flex-col gap-2 flex-1">
                <div className="label flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex items-center gap-1.5">
                    <i className="inline-block w-2 h-2 rounded-full" style={{ background: s.color }} />
                    {s.topic}
                  </span>
                  <span className="normal-case tracking-normal">{s.source}</span>
                  <span className="normal-case tracking-normal">{s.ago}</span>
                </div>
                <Link href={s.href} className="font-display font-semibold text-[1.05rem] leading-snug hover:underline">
                  {s.title}
                </Link>
                {s.summary && <p className="text-sm text-ink2 line-clamp-3">{s.summary}</p>}
                <div className="grid grid-cols-[1fr_1.4fr] gap-2 mt-auto pt-2">
                  <label className={`btn w-full cursor-pointer ${on ? "" : "btn-ghost"}`}>
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(s.id)} aria-label={`Select: ${s.title}`} />
                    {on ? "✓ Selected" : "Select"}
                  </label>
                  <Link href={s.href} className="btn btn-red">Write</Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-[4.5rem] md:bottom-6 z-30 px-4 pointer-events-none" role="region" aria-label="Selected stories">
          <div className="pointer-events-auto mx-auto max-w-xl rounded-2xl border border-ink bg-paper shadow-xl p-3 flex items-center gap-3">
            <span className="font-display font-semibold flex-1">
              {chosen.length} selected
            </span>
            <button type="button" className="btn btn-ghost" onClick={() => setPicked([])}>Clear</button>
            <Link href={writeHref(chosen)} className="btn btn-red">
              Write {chosen.length > 1 ? `all ${chosen.length}` : ""} →
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
