"use client";

import { useId, useState, useTransition } from "react";
import { lookupVideo, type Lookup } from "./actions";
import type { DownloadOption } from "@/lib/youtube";

export const fileHref = (id: string, opt: string) => `/studio/download/file?v=${id}&f=${opt}`;

export function Downloader({ initialUrl, initialError }: { initialUrl: string; initialError: string }) {
  const uid = useId();
  const [url, setUrl] = useState(initialUrl);
  const [result, setResult] = useState<Lookup | null>(initialError ? { ok: false, error: initialError } : null);
  const [preparing, setPreparing] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setPreparing(null);
    start(async () => setResult(await lookupVideo(url)));
  };

  const group = (title: string, items: DownloadOption[], id: string) => (
    <div className="flex flex-col gap-2">
      <h3 className="label">{title}</h3>
      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {items.map((o) => (
          <li key={o.id}>
            <a
              href={fileHref(id, o.id)}
              download
              onClick={() => setPreparing(o.label)}
              className="btn btn-ghost w-full !flex-col !items-start !gap-0 text-left"
            >
              <span className="font-display font-semibold">{o.label}</span>
              <span className="text-xs text-ink3 font-normal">{o.detail}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor={`${uid}-url`} className="font-display font-semibold">YouTube link</label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id={`${uid}-url`}
            type="url"
            inputMode="url"
            autoComplete="off"
            required
            placeholder="https://www.youtube.com/watch?v=…"
            className="field flex-1"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button type="submit" className="btn btn-red" disabled={pending}>
            {pending ? "Checking…" : "Get formats"}
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <p role="alert" className="rounded-2xl border border-take bg-takewash px-4 py-3 text-sm">{result.error}</p>
      )}

      {result?.ok && (
        <section aria-label="Download formats" className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-5">
          <div className="grid grid-cols-[112px_1fr] gap-3 items-start">
            {result.thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={result.thumbnail} alt="" className="w-28 aspect-video rounded-lg border border-line object-cover" />
            ) : (
              <div className="w-28 aspect-video rounded-lg border border-line bg-bg" />
            )}
            <div className="min-w-0">
              <h2 className="font-display font-semibold leading-snug break-words">{result.title}</h2>
              <p className="text-sm text-ink2">{[result.channel, result.duration].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {group("Video", result.video, result.id)}
          {group("Audio only", result.audio, result.id)}
          <p role="status" className="text-sm text-ink2">
            {preparing
              ? `Preparing ${preparing}… the download starts by itself when it's ready. Long videos can take a few minutes.`
              : "The server downloads and converts the file first, so the download can take a minute to start."}
          </p>
        </section>
      )}
    </div>
  );
}
