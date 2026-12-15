import sharp from "sharp";
import { readDB } from "@/lib/store";
import { quoteCard } from "@/lib/quote-card";
import { publicImage } from "@/lib/rights";

/**
 * Share card for a website post.
 * GET /api/card/<postId>?format=square|wide&type=png|jpg
 * Square 1080×1080 is the Instagram format; Instagram's API only accepts JPEG, hence type=jpg.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const wide = q.get("format") === "wide";
  const jpg = q.get("type") === "jpg";
  const db = await readDB();
  const post = db.posts.find((p) => p.id === id && p.platform === "site");
  if (!post) return new Response("Not found", { status: 404 });
  const story = db.stories.find((s) => s.id === post.storyId);
  const png = await quoteCard({
    comment: post.comment,
    headline: post.headline ?? story?.title ?? "",
    source: story?.source ?? "",
    image: publicImage(story?.image),
    ...(wide ? { width: 1200, height: 630 } : { width: 1080, height: 1080 }),
  });
  if (!jpg) return png;
  const out = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(out), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=300" } });
}
