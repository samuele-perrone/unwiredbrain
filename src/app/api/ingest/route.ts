import { handleSchedule } from "@vercel/schedules";
import { revalidatePath } from "next/cache";
import { ingest } from "@/lib/ingest";

// Private function: only Vercel's scheduler can invoke it (schedule/v1beta trigger in vercel.json).
export const maxDuration = 120;

export const POST = handleSchedule(async (metadata) => {
  const added = await ingest();
  revalidatePath("/studio");
  console.log(`[ingest] ${metadata.name} ${metadata.executionId}: ${added} new stories`);
});
