import { readDB } from "@/lib/store";
import { quoteCard } from "@/lib/quote-card";
import { findPost } from "@/lib/slug";
import { publicImage } from "@/lib/rights";

export const alt = "Unwired Brain take";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await readDB();
  const found = findPost(db.posts, slug);
  const post = found?.platform === "site" ? found : undefined;
  const story = post ? db.stories.find((s) => s.id === post.storyId) : undefined;
  return quoteCard({
    comment: post?.comment ?? "Unwired Brain",
    headline: post?.headline ?? story?.title ?? "",
    source: story?.source ?? "",
    image: publicImage(story?.image),
    ...size,
  });
}
