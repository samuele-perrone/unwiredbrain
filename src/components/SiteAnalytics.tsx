"use client";

import { Analytics } from "@vercel/analytics/next";

// Vercel Web Analytics: cookieless (no consent banner needed). Only public pages count:
// Sam's own studio and login visits are dropped so they don't inflate the numbers.
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const path = new URL(event.url).pathname;
        return path.startsWith("/studio") || path.startsWith("/login") ? null : event;
      }}
    />
  );
}
