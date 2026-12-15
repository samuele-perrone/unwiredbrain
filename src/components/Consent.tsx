"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CONSENT_KEY } from "@/lib/ads";

type Choice = "granted" | "denied";
declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function apply(choice: Choice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // private mode: choice lasts for this page only
  }
  window.dispatchEvent(new CustomEvent("ub:consent", { detail: choice }));
  window.gtag?.("consent", "update", {
    ad_storage: choice,
    ad_user_data: choice,
    ad_personalization: choice,
    analytics_storage: choice,
  });
}

/** Cookie banner (only rendered when ads or Google Analytics are switched on). "Cookie settings" in the footer reopens it. */
export function ConsentBanner({ ads, analytics }: { ads: boolean; analytics: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(CONSENT_KEY);
    } catch {
      saved = null;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved choice after hydration
    if (saved !== "granted" && saved !== "denied") setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener("ub:cookie-settings", reopen);
    return () => window.removeEventListener("ub:cookie-settings", reopen);
  }, []);

  if (!open) return null;
  const choose = (c: Choice) => {
    apply(c);
    setOpen(false);
  };

  return (
    <div role="dialog" aria-label="Cookie choices" className="fixed inset-x-0 bottom-0 z-40 px-4 safe-bottom pt-2">
      <div className="mx-auto max-w-2xl rounded-2xl border border-line bg-paper p-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,.5)] flex flex-col gap-3">
        <p className="text-sm text-ink2">
          {ads && (
            <>
              Unwired Brain is free and supported by ads from Google. With your OK, Google can use cookies to show ads that are more relevant
              to you; say no and you&apos;ll still see ads, just less personalised ones.{" "}
            </>
          )}
          {analytics && (
            <>
              {ads ? "We'd also" : "We'd"} like to use Google Analytics cookies to understand how the site is used, so we can improve it.
              {!ads && " Say no and nothing changes for you."}{" "}
            </>
          )}
          <Link href="/privacy" className="underline">Privacy policy</Link>
        </p>
        <div className="flex flex-wrap gap-2 justify-end">
          <button className="btn btn-ghost" onClick={() => choose("denied")}>No thanks</button>
          <button className="btn" onClick={() => choose("granted")}>Accept</button>
        </div>
      </div>
    </div>
  );
}

export function CookieSettingsLink() {
  return (
    <button type="button" className="label hover:text-ink" onClick={() => window.dispatchEvent(new Event("ub:cookie-settings"))}>
      Cookie settings
    </button>
  );
}
