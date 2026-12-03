import type { Metadata } from "next";
import { Logo, Wordmark } from "@/components/Logo";
import { login } from "./actions";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  return (
    <main id="main" className="flex-1 flex items-center justify-center px-4 py-16">
      <form action={login} className="w-full max-w-sm flex flex-col gap-4">
        <div className="flex items-center gap-3 mb-4">
          <Logo className="w-12 h-12" />
          <Wordmark className="text-3xl" />
        </div>
        <input type="hidden" name="next" value={typeof next === "string" ? next : "/studio"} />
        <label htmlFor="password" className="label">Studio password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" required autoFocus />
        {error && <p className="rounded-xl bg-takewash text-take p-3 text-sm">Wrong password. Try again.</p>}
        <button type="submit" className="btn !py-3">Sign in</button>
      </form>
    </main>
  );
}
