"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deletePost } from "../actions";
import type { Platform } from "@/lib/types";

/** Two-step delete (browser confirm dialogs don't work everywhere, so the confirmation is inline). */
export function DeleteButton({ postId, platform, redirectTo }: { postId: string; platform: Platform; redirectTo?: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  if (!asking)
    return (
      <button type="button" onClick={() => setAsking(true)} className="label hover:text-take">
        Delete
      </button>
    );

  return (
    <span className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-ink2">{platform === "site" ? "Remove from your website?" : `Remove this record? The post stays on ${platform === "x" ? "X" : platform === "facebook" ? "Facebook" : "Instagram"}.`}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await deletePost(postId);
            if (!r.ok) return setError(r.error);
            if (redirectTo) router.push(redirectTo);
            else router.refresh();
          })
        }
        className="btn btn-red !py-1 !px-3 !text-xs"
      >
        {pending ? "Deleting…" : "Yes, delete"}
      </button>
      <button type="button" onClick={() => setAsking(false)} className="btn btn-ghost !py-1 !px-3 !text-xs">Cancel</button>
      {error && <span className="text-take">{error}</span>}
    </span>
  );
}
