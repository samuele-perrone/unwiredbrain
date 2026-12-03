import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BottomNav, BottomNavView, TopNav, TopNavView } from "./nav";

export const metadata: Metadata = { title: "Studio", robots: { index: false } };

export default function StudioLayout({ children }: LayoutProps<"/studio">) {
  return (
    <div className="flex-1 flex flex-col">
      <header className="sticky top-0 z-20 bg-bg/90 backdrop-blur border-b border-line" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto max-w-5xl px-4 h-14 flex items-center justify-between gap-4">
          <Link href="/studio" className="flex items-center gap-2 font-display">
            <Logo className="w-7 h-7" />
            <span className="font-normal">Studio</span>
          </Link>
          <Suspense fallback={<TopNavView path="" />}>
            <TopNav />
          </Suspense>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="label hover:text-ink">View site ↗</Link>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1 mx-auto w-full max-w-5xl px-4 pt-5 pb-28 md:pb-12">{children}</main>
      <Suspense fallback={<BottomNavView path="" />}>
        <BottomNav />
      </Suspense>
    </div>
  );
}
