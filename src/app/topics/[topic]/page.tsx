import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FeedPage } from "@/components/feed/FeedPage";
import { TOPICS } from "@/lib/topics";
import { outletName } from "@/lib/ingest";
import type { TopicId } from "@/lib/types";

const find = (id: string) => TOPICS.find((t) => t.id === id);

/** "BBC News, The Guardian, Sky News and more": the outlets this topic's feeds come from. */
function outletsOf(id: TopicId, max = 3): string {
  const names = [...new Set(find(id)!.feeds.map((f) => outletName(f, "")).filter(Boolean))];
  if (names.length > max) return `${names.slice(0, max).join(", ")} and more`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join("");
}

/** The 11 topic pages are known at build time; any other /topics/<x> gets a real 404 from proxy.ts. */
export function generateStaticParams() {
  return TOPICS.map((t) => ({ topic: t.id }));
}

export async function generateMetadata({ params, searchParams }: PageProps<"/topics/[topic]">): Promise<Metadata> {
  const [{ topic }, sp] = await Promise.all([params, searchParams]);
  const t = find(topic);
  if (!t) return {};
  const title = `${t.label} news`;
  const description = `The latest ${t.label} news from ${outletsOf(t.id)}, in one feed. Updated every few hours.`;
  return {
    title,
    description,
    alternates: { canonical: `/topics/${t.id}` },
    openGraph: { title, description, url: `/topics/${t.id}` },
    ...(sp.q ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function TopicPage({ params, searchParams }: PageProps<"/topics/[topic]">) {
  const { topic } = await params;
  const t = find(topic);
  if (!t) notFound();
  return <FeedPage searchParams={searchParams} topic={t.id} />;
}
