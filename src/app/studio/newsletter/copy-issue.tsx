"use client";

import { useState } from "react";

/** Copies the issue as rich text (links and headings survive pasting into Substack), with plain text as a fallback. */
export function CopyIssue({ title, html, text }: { title: string; html: string; text: string }) {
  const [done, setDone] = useState<"" | "title" | "issue" | "error">("");
  const flash = (v: typeof done) => {
    setDone(v);
    setTimeout(() => setDone(""), 2500);
  };
  const copyIssue = async () => {
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([text], { type: "text/plain" }) })]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      flash("issue");
    } catch {
      flash("error");
    }
  };
  const copyTitle = async () => {
    try {
      await navigator.clipboard.writeText(title);
      flash("title");
    } catch {
      flash("error");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-ghost" onClick={copyTitle}>{done === "title" ? "✓ Title copied" : "Copy title"}</button>
      <button type="button" className="btn btn-red" onClick={copyIssue}>{done === "issue" ? "✓ Issue copied" : "Copy issue"}</button>
      {done === "error" && <span className="text-sm text-take" role="status">Couldn&apos;t copy. Select the preview and copy it.</span>}
    </div>
  );
}
