import { handleSchedule } from "@vercel/schedules";
import { revalidatePath, revalidateTag } from "next/cache";
import { NEWS_TAG } from "@/lib/news";
import { ingest } from "@/lib/ingest";
import { pruneEvents } from "@/lib/social";

// Private function: only Vercel's scheduler can invoke it (schedule/v1beta trigger in vercel.json).
export const maxDuration = 120;

export const POST = handleSchedule(async (metadata) => {
  const added = await ingest();
  await pruneEvents().catch((e) => console.error("[ingest] pruning read counts failed", e));
  revalidatePath("/studio");
  revalidatePath("/");
  revalidateTag(NEWS_TAG, "max"); // new stories and pictures: the next visit refreshes the shared news list
  console.log(`[ingest] ${metadata.name} ${metadata.executionId}: ${added} new stories`);
});
