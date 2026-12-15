"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

const send = (id: string, kind: "view" | "click") => {
  const body = JSON.stringify({ id, kind });
  if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" })))
    void fetch("/api/events", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
};

/**
 * Counts for the "Most read" board: a view when a card stays at least half on screen for a second, a click when
 * someone opens the original article. Each counted once per page.
 */
export function ViewTracker() {
  useEffect(() => {
    const seen = new Set<string>();
    const timers = new Map<Element, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.item;
          if (!id || seen.has(id)) continue;
          if (e.isIntersecting) timers.set(e.target, window.setTimeout(() => (seen.add(id), send(id, "view")), 1000));
          else window.clearTimeout(timers.get(e.target));
        }
      },
      { threshold: 0.5 },
    );
    const watch = () => document.querySelectorAll("[data-item]").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });

    const clicked = new Set<string>();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[data-out]") as HTMLAnchorElement | null;
      const id = a?.dataset.out;
      if (id && !clicked.has(id)) {
        clicked.add(id);
        send(id, "click");
        track("read_article", { item_id: id, link_domain: (() => { try { return new URL(a!.href).hostname; } catch { return ""; } })() });
      }
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, []);
  return null;
}
