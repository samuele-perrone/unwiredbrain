import Link from "next/link";
import { Suspense } from "react";
import { Logo, Wordmark } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { AccountButton } from "./feed/Account";
import { getViewer } from "@/lib/viewer";

async function Account() {
  const { user } = await getViewer();
  return <AccountButton user={user} />;
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto max-w-6xl px-4 py-2.5 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Unwired Brain home">
          <Logo className="w-9 h-9" />
          <Wordmark className="text-xl" />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-3">
          <ThemeToggle />
          <Suspense fallback={<span className="h-9 w-9" />}>
            <Account />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
