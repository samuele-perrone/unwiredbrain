import { connection } from "next/server";
import { leads } from "@/lib/social";
import { toCsv } from "@/lib/insights";
import { requireStudio } from "@/lib/guard";

// Studio only (proxy.ts guards /studio/*; checked again here): readers who opted in to an email, as CSV.
export async function GET() {
  await connection();
  try {
    await requireStudio();
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }
  const rows = await leads();
  const csv = toCsv(
    ["email", "name", "signed_up", "roundup_opt_in", "partner_offers_opt_in", "top_topics"],
    rows.map((r) => [r.email, r.name, r.createdAt ?? "", r.roundupAt ?? "", r.partnersAt ?? "", r.topics.join(" ")]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="unwired-brain-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
