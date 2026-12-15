"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/studio", label: "News", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/studio/add", label: "Add link", icon: "M12 5v14M5 12h14" },
  { href: "/studio/posted", label: "Posted", icon: "M5 13l4 4L19 7" },
  { href: "/studio/insights", label: "Insights", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/studio/newsletter", label: "Newsletter", icon: "M4 6h16v12H4zM4 7l8 6 8-6" },
  { href: "/studio/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" },
];

const active = (path: string, href: string) => (href === "/studio" ? path === "/studio" || path.startsWith("/studio/story") : path.startsWith(href));

export function TopNav() {
  return <TopNavView path={usePathname()} />;
}

export function TopNavView({ path }: { path: string }) {
  return (
    <nav className="hidden md:flex gap-1 font-display font-medium text-sm">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`px-3 py-1.5 rounded-lg ${active(path, t.href) ? "bg-wash text-ink font-semibold" : "text-ink2 hover:text-ink"}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  return <BottomNavView path={usePathname()} />;
}

export function BottomNavView({ path }: { path: string }) {
  return (
    <nav className="md:hidden fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-line bg-paper/95 backdrop-blur safe-bottom pt-2">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`flex flex-col items-center gap-1 text-[11px] font-display font-medium ${active(path, t.href) ? "text-ink font-semibold" : "text-ink3"}`}>
          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d={t.icon} />
          </svg>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
