import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, authConfigured, verifySession } from "@/lib/session";
import { TOPICS } from "@/lib/topics";

// Guards the private studio (pages + server actions, which POST to the same paths) and the X connect flow.
export async function proxy(req: NextRequest) {
  // Only the 11 topics have pages: anything else under /topics is a real 404 (not a "soft" one search engines dislike).
  if (req.nextUrl.pathname.startsWith("/topics")) {
    const id = req.nextUrl.pathname.split("/")[2];
    return id && TOPICS.some((t) => t.id === id) ? NextResponse.next() : NextResponse.rewrite(new URL("/_no-such-topic", req.url));
  }
  if (!authConfigured()) {
    // Local dev without STUDIO_PASSWORD stays open; production must never be.
    if (process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview")
      return new NextResponse("Studio is locked: set STUDIO_PASSWORD in the Vercel project.", { status: 503 });
    return NextResponse.next();
  }
  if (await verifySession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) return new NextResponse("Unauthorized", { status: 401 });
  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/studio/:path*", "/studio", "/api/x/:path*", "/api/meta/:path*", "/topics", "/topics/:path*"],
};
