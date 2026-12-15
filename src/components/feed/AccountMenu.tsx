"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signOut } from "@/app/actions";

/** Tapping the avatar in the header: who you are, Your account, Starred, Sign out. */
export function AccountMenu({ name, email, avatar }: { name: string; email: string; avatar: ReactNode }) {
  const [open, setOpen] = useState(false);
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

  const item = "flex w-full items-center rounded-lg px-3 py-2 text-sm font-display font-medium text-ink hover:bg-wash text-left";
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu: ${name}`} onClick={() => setOpen((o) => !o)} className="rounded-full block">
        {avatar}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-line bg-paper p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,.45)]">
          <div className="px-3 py-2 border-b border-line mb-1">
            <p className="font-display font-semibold text-sm truncate">{name}</p>
            <p className="text-xs text-ink3 truncate">{email}</p>
          </div>
          <Link role="menuitem" href="/account" className={item} onClick={() => setOpen(false)}>Your account</Link>
          <Link role="menuitem" href="/starred" className={item} onClick={() => setOpen(false)}>Starred</Link>
          <form action={signOut}>
            <button role="menuitem" type="submit" className={item}>Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
