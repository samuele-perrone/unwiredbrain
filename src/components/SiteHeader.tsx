import Link from "next/link";
import { Logo, Wordmark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { SocialLinks } from "./SocialLinks";

export function SiteHeader() {
  return (
    <header className="border-b border-line" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto max-w-5xl px-4 py-4 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3">
          <Logo className="w-10 h-10" />
          <Wordmark className="text-2xl" />
        </Link>
        <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 font-display text-sm text-ink2">
          <SocialLinks />
          <Link href="/studio" className="hover:text-ink ml-1">Studio</Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
