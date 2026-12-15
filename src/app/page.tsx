import type { Metadata } from "next";
import { FeedPage } from "@/components/feed/FeedPage";
import { TOPICS } from "@/lib/topics";

// Search results and old ?topic= links: not indexed / pointed at the topic's own page.
export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  const sp = await searchParams;
  const topic = TOPICS.find((t) => t.id === sp.topic);
  if (sp.q) return { title: `Search: ${String(sp.q).slice(0, 60)}`, robots: { index: false, follow: true } };
  if (topic) return { alternates: { canonical: `/topics/${topic.id}` } };
  if (sp.tab || sp.n) return { alternates: { canonical: "/" } };
  return {};
}

export default function Home({ searchParams }: PageProps<"/">) {
  return <FeedPage searchParams={searchParams} />;
}
