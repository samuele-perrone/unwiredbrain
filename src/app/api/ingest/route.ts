import { handleSchedule } from "@vercel/schedules";
import { revalidatePath } from "next/cache";
import { ingest } from "@/lib/ingest";
import { pruneEvents } from "@/lib/social";

// Private function: only Vercel's scheduler can invoke it (schedule/v1beta trigger in vercel.json).
export const maxDuration = 120;

export const POST = handleSchedule(async (metadata) => {
  const added = await ingest();
  await pruneEvents().catch((e) => console.error("[ingest] pruning read counts failed", e));
  revalidatePath("/studio");
  revalidatePath("/");
  console.log(`[ingest] ${metadata.name} ${metadata.executionId}: ${added} new stories`);
});
