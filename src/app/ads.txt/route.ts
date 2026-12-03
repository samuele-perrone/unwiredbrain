import { adsEnabled, publisherId } from "@/lib/ads";

// /ads.txt: tells ad buyers that Google AdSense is authorised to sell ads on this site.
// f08c47fec0942fa0 is Google's published certification authority ID.
export function GET() {
  if (!adsEnabled()) return new Response("# No advertising partners yet.\n", { status: 404, headers: { "content-type": "text/plain" } });
  return new Response(`google.com, ${publisherId()}, DIRECT, f08c47fec0942fa0\n`, { headers: { "content-type": "text/plain" } });
}
