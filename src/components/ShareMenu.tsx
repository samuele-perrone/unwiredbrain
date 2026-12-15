"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  /** Absolute URL of the take on unwiredbrain.com */
  url: string;
  headline: string;
  comment: string;
  className?: string;
  /** "icon" = compact button for lists, "full" = labelled button for the post page */
  variant?: "icon" | "full";
}

import { trimForX as forX } from "@/lib/xlen";

const enc = encodeURIComponent;

const ICONS: Record<string, React.ReactNode> = {
  x: <path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />,
  facebook: <path fill="currentColor" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />,
  linkedin: <path fill="currentColor" d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />,
  whatsapp: <path fill="currentColor" d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.47 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.79h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zm8.41-18.3A11.82 11.82 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41z" />,
  threads: <path fill="currentColor" d="M17.6 11.1c-.1-.05-.2-.1-.3-.14-.18-3.3-1.98-5.18-5-5.2h-.04c-1.8 0-3.3.77-4.22 2.17l1.66 1.14c.69-1.05 1.77-1.27 2.56-1.27h.03c1 0 1.74.3 2.23.86.35.41.59.98.71 1.69-.9-.15-1.86-.2-2.9-.14-2.92.17-4.8 1.87-4.67 4.24.06 1.2.66 2.23 1.68 2.9.86.57 1.98.85 3.14.79 1.53-.08 2.73-.67 3.57-1.73.63-.81 1.03-1.85 1.21-3.17.73.44 1.27 1.02 1.57 1.72.51 1.18.54 3.12-1.04 4.7-1.39 1.38-3.05 1.98-5.57 2-2.79-.02-4.9-.92-6.27-2.66C4.68 17.37 4 15 3.98 12c.02-3 .7-5.37 2.02-7.04C7.37 3.22 9.48 2.32 12.27 2.3c2.81.02 4.96.92 6.38 2.69.7.86 1.22 1.95 1.57 3.22l1.95-.52c-.42-1.56-1.08-2.9-1.98-4.01C18.36 1.4 15.71.24 12.28.22h-.01C8.84.24 6.23 1.4 4.48 3.62 2.93 5.6 2.13 8.34 2.1 11.99v.02c.03 3.65.83 6.4 2.38 8.38 1.75 2.22 4.36 3.37 7.79 3.4h.01c3.05-.02 5.2-.82 6.98-2.6 2.32-2.32 2.25-5.23 1.49-7.01-.55-1.27-1.6-2.3-3.04-2.98l-.11-.1zm-5.3 4.98c-1.28.07-2.6-.5-2.67-1.73-.05-.91.65-1.93 2.75-2.05.24-.01.48-.02.71-.02.76 0 1.47.07 2.12.21-.24 3.02-1.66 3.52-2.91 3.59z" />,
  bluesky: <path fill="currentColor" d="M5.2 2.8C7.95 4.87 10.9 9.06 12 11.33c1.1-2.27 4.05-6.46 6.8-8.53 1.98-1.49 5.2-2.65 5.2 1.03 0 .73-.42 6.17-.67 7.05-.86 3.07-3.99 3.85-6.78 3.38 4.87.83 6.1 3.57 3.43 6.32-5.08 5.21-7.3-1.31-7.87-2.98-.1-.31-.15-.45-.15-.33 0-.12-.05.02-.15.33-.57 1.67-2.79 8.19-7.87 2.98-2.67-2.75-1.44-5.49 3.43-6.32-2.79.47-5.92-.31-6.78-3.38C.42 10.03 0 4.59 0 3.86 0 .18 3.22 1.34 5.2 2.83z" />,
  reddit: <path fill="currentColor" d="M24 11.78a2.6 2.6 0 0 0-4.43-1.85 12.8 12.8 0 0 0-6.9-2.2l1.18-5.5 3.84.82a1.86 1.86 0 1 0 .2-.92l-4.3-.92a.47.47 0 0 0-.56.36l-1.31 6.15a12.85 12.85 0 0 0-7 2.2 2.6 2.6 0 1 0-2.86 4.25 5.1 5.1 0 0 0-.06.78c0 3.97 4.62 7.2 10.32 7.2 5.7 0 10.32-3.23 10.32-7.2 0-.26-.02-.52-.06-.77A2.6 2.6 0 0 0 24 11.78zM6.67 13.6a1.86 1.86 0 1 1 3.72 0 1.86 1.86 0 0 1-3.72 0zm10.38 4.92c-1.27 1.27-3.7 1.37-4.42 1.37-.72 0-3.15-.1-4.42-1.37a.48.48 0 1 1 .68-.68c.8.8 2.5 1.08 3.74 1.08s2.94-.28 3.74-1.08a.48.48 0 1 1 .68.68zm-.33-3.06a1.86 1.86 0 1 1 0-3.72 1.86 1.86 0 0 1 0 3.72z" />,
  email: <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2" /><path d="m3 6 9 7 9-7" /></g>,
  link: <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M10 14a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1 1" /><path d="M14 10a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1-1" /></g>,
  share: <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></g>,
};

const Icon = ({ name, className = "h-4 w-4" }: { name: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{ICONS[name]}</svg>
);

export function ShareMenu({ url, headline, comment, className = "", variant = "icon" }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  // News stories have no comment: share just the headline.
  const text = comment ? `${headline}: “${comment}”` : headline;
  const short = forX(comment || headline);
  const targets = [
    { id: "x", label: "X", href: `https://x.com/intent/post?text=${enc(short)}&url=${enc(url)}` },
    { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${enc(`${text} ${url}`)}` },
    { id: "threads", label: "Threads", href: `https://www.threads.net/intent/post?text=${enc(`${short} ${url}`)}` },
    { id: "bluesky", label: "Bluesky", href: `https://bsky.app/intent/compose?text=${enc(`${short} ${url}`)}` },
    { id: "reddit", label: "Reddit", href: `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(headline)}` },
    { id: "email", label: "Email", href: `mailto:?subject=${enc(headline)}&body=${enc(`${text}\n\n${url}`)}` },
  ];

  const onShare = async () => {
    // Phones: the system share sheet (includes Instagram, WhatsApp, Messages…). Desktop: our menu.
    if (typeof navigator !== "undefined" && navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: headline, text: comment ? `“${comment}”` : headline, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    setOpen((o) => !o);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  return (
    <div ref={box} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        onClick={onShare}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Share “${headline}”`}
        className={
          variant === "full"
            ? "btn btn-ghost !py-2"
            : "inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-ink3 hover:text-ink hover:bg-wash font-display font-medium text-xs"
        }
      >
        <Icon name="share" className={variant === "full" ? "h-4 w-4" : "h-[15px] w-[15px]"} />
        Share
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-line bg-paper p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,.45)]">
          {targets.map((t) => (
            <a
              key={t.id}
              role="menuitem"
              href={t.href}
              target={t.id === "email" ? undefined : "_blank"}
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink hover:bg-wash"
            >
              <Icon name={t.id} />
              <span className="font-display font-medium">{t.label}</span>
            </a>
          ))}
          <button role="menuitem" type="button" onClick={copy} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink hover:bg-wash">
            <Icon name="link" />
            <span className="font-display font-medium">{copied ? "Link copied" : "Copy link"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
