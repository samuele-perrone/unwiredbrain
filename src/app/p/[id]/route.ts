import { readDB } from "@/lib/store";
import { postHref } from "@/lib/slug";

// Old /p/<id> links (already shared on X) permanently redirect to the readable /takes/<slug> address.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { posts } = await readDB();
  const post = posts.find((p) => p.id === id && p.platform === "site");
  return Response.redirect(new URL(post ? postHref(post) : "/", req.url), post ? 308 : 307);
}
