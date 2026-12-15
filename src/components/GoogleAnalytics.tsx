"use client";

import { useEffect } from "react";
import { CONSENT_KEY } from "@/lib/ads";

/**
 * Google Analytics 4, loaded only after the visitor accepts cookies (and never in the studio: it sits in the public
 * footer). Page views on in-app navigation come from GA's enhanced measurement (browser history changes).
 */
export function GoogleAnalytics({ id }: { id: string }) {
  useEffect(() => {
    const load = () => {
      if (document.getElementById("ga4")) return;
      const s = document.createElement("script");
      s.id = "ga4";
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.append(s);
      window.gtag?.("js", new Date());
      window.gtag?.("config", id);
    };
    try {
      if (localStorage.getItem(CONSENT_KEY) === "granted") load();
    } catch {
      // storage blocked: wait for an explicit choice
    }
    const onChoice = (e: Event) => (e as CustomEvent<string>).detail === "granted" && load();
    window.addEventListener("ub:consent", onChoice);
    return () => window.removeEventListener("ub:consent", onChoice);
  }, [id]);
  return null;
}
