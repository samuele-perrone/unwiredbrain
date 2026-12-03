import { TOPICS } from "@/lib/topics";
import { addStoryByUrl } from "../actions";
import { SubmitButton } from "../submit-button";

export default async function AddPage({ searchParams }: PageProps<"/studio/add">) {
  const { error, url } = await searchParams;
  return (
    <div className="flex flex-col gap-5 max-w-xl">
      <div>
        <h1 className="font-display text-3xl font-semibold">Add a link</h1>
        <p className="text-ink2 text-sm mt-1">Found something while browsing? Paste the article link and comment on it like any other story.</p>
      </div>
      <form action={addStoryByUrl} className="flex flex-col gap-3">
        <label htmlFor="url" className="label">Article link</label>
        <input id="url" name="url" className="field" placeholder="https://…" inputMode="url" defaultValue={typeof url === "string" ? url : ""} required />
        <label htmlFor="topic" className="label">Topic</label>
        <select id="topic" name="topic" className="field" defaultValue="world">
          {TOPICS.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        {typeof error === "string" && <p className="rounded-xl bg-takewash text-take p-3 text-sm">{error}</p>}
        <SubmitButton className="btn btn-red !py-3" pending="Reading the article…">Open it</SubmitButton>
      </form>
    </div>
  );
}
