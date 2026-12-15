import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Avatar, GoogleButton } from "@/components/feed/Account";
import { deleteAccount, saveTopics, signOut } from "@/app/actions";
import { getViewer } from "@/lib/viewer";
import { signInEnabled } from "@/lib/google";
import { TOPICS } from "@/lib/topics";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <div className="flex-1 flex flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[620px] px-4 py-6 flex-1 flex flex-col gap-6">
        <h1 className="font-display text-2xl font-semibold">Your account</h1>
        <Suspense fallback={<p className="text-ink2">Loading…</p>}>
          <Account searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const [sp, { user }] = await Promise.all([searchParams, getViewer()]);

  if (!user)
    return (
      <section className="rounded-2xl border border-line bg-paper p-5 flex flex-col gap-4 items-start">
        {sp.error === "signin" && <p role="alert" className="text-take">Signing in with Google didn’t work. Please try again.</p>}
        {signInEnabled() ? (
          <>
            <p className="text-ink2">Sign in with your Google account to choose the topics in your feed and keep your stars and likes on every device. We only use your name, email address and profile picture.</p>
            <GoogleButton next="/account" />
          </>
        ) : (
          <p className="text-ink2">Accounts are coming soon. Until then, your likes and stars are saved on this device.</p>
        )}
      </section>
    );

  const mine = user.topics ?? TOPICS.map((t) => t.id);
  return (
    <>
      <section className="rounded-2xl border border-line bg-paper p-5 flex items-center gap-4">
        <Avatar user={user} className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold truncate">{user.name}</p>
          <p className="text-sm text-ink2 truncate">{user.email}</p>
        </div>
        <form action={signOut}>
          <button type="submit" className="press press-sm">Sign out</button>
        </form>
      </section>

      <section id="topics" aria-labelledby="topics-title" className="rounded-2xl border border-line bg-paper p-5 flex flex-col gap-4 scroll-mt-20">
        <div>
          <h2 id="topics-title" className="font-display text-xl font-semibold">Your topics</h2>
          <p className="text-sm text-ink2">Your feed shows news from the topics you tick. Search still looks through everything.</p>
        </div>
        <form action={saveTopics} className="flex flex-col gap-4">
          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <legend className="sr-only">Topics in your feed</legend>
            {TOPICS.map((t) => (
              <label key={t.id} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 cursor-pointer has-[:checked]:border-ink">
                <input type="checkbox" name="topic" value={t.id} defaultChecked={mine.includes(t.id)} className="h-5 w-5 accent-[var(--ink)]" />
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} aria-hidden="true" />
                <span className="font-display font-medium">{t.label}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="press press-primary self-start">Save topics</button>
        </form>
      </section>

      <section aria-labelledby="delete-title" className="rounded-2xl border border-line bg-paper p-5 flex flex-col gap-3">
        <h2 id="delete-title" className="font-display text-xl font-semibold">Delete your account</h2>
        <p className="text-sm text-ink2">Removes your account, topics, likes and stars from Unwired Brain straight away.</p>
        {sp.error === "confirm" && <p role="alert" className="text-take text-sm">Type “delete” to confirm.</p>}
        <form action={deleteAccount} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Type “delete” to confirm
            <input name="confirm" autoComplete="off" className="field !py-2 w-48" />
          </label>
          <button type="submit" className="press !text-take !border-take">Delete account</button>
        </form>
      </section>
    </>
  );
}
