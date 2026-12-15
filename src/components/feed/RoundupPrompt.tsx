"use client";

import { useState, useTransition } from "react";
import { answerRoundup } from "@/app/actions";

/** Once per device, for signed-in readers who haven't opted in: "Get the weekly roundup by email?" */
export function RoundupPrompt() {
  const [done, setDone] = useState<null | "yes" | "no">(null);
  const [pending, start] = useTransition();
  const answer = (yes: boolean) =>
    start(async () => {
      await answerRoundup(yes);
      setDone(yes ? "yes" : "no");
    });
  if (done === "no") return null;
  return (
    <section aria-labelledby="roundup-title" className="rounded-2xl border border-line bg-paper p-4 flex flex-col gap-3">
      <h2 id="roundup-title" className="font-display font-semibold text-lg">The weekly roundup</h2>
      {done === "yes" ? (
        <p role="status" className="text-sm text-ink2">You’re in. Change it any time in Your account → Emails.</p>
      ) : (
        <>
          <p className="text-sm text-ink2">The week’s most-read stories in your topics, by email. Free, unsubscribe any time.</p>
          <div className="flex gap-2">
            <button type="button" className="press press-primary press-sm" disabled={pending} onClick={() => answer(true)}>Yes, send it</button>
            <button type="button" className="press press-sm" disabled={pending} onClick={() => answer(false)}>No thanks</button>
          </div>
        </>
      )}
    </section>
  );
}
