import type { MetadataRoute } from "next";
import { readDB } from "@/lib/store";
import { isLive } from "@/lib/posts";
import { postHref } from "@/lib/slug";
import { SITE_URL } from "@/lib/site";
import { TOPICS } from "@/lib/topics";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { posts } = await readDB();
  const takes = posts.filter((p) => p.platform === "site" && isLive(p));
  const latest = takes.map((p) => p.editedAt ?? p.publishAt ?? p.postedAt).sort().pop();
  return [
    { url: SITE_URL, lastModified: latest ? new Date(latest) : undefined, changeFrequency: "hourly", priority: 1 },
    ...takes.map((p) => ({
      url: `${SITE_URL}${postHref(p)}`,
      lastModified: new Date(p.editedAt ?? p.publishAt ?? p.postedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...TOPICS.map((t) => ({ url: `${SITE_URL}/topics/${t.id}`, changeFrequency: "hourly" as const, priority: 0.9 })),
    { url: `${SITE_URL}/publishers`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
