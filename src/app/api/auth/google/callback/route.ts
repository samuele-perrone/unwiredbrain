import { NextResponse, type NextRequest } from "next/server";
import { ANON_COOKIE, OAUTH_COOKIE, googleConfigured, openOAuth, readIdToken } from "@/lib/google";
import { safeEqual } from "@/lib/session";
import { appUrl } from "@/lib/x";
import { finishSignIn } from "../../signin";

// Step 2: Google sends the reader back with a code; swap it (with the PKCE verifier) for their ID token.
export async function GET(req: NextRequest) {
  const fail = (why: string) => {
    console.error(`[auth] Google sign-in failed: ${why}`);
    const res = NextResponse.redirect(new URL("/account?error=signin", appUrl()));
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
    return res;
  };
  if (!googleConfigured()) return fail("not configured");
  const p = req.nextUrl.searchParams;
  const saved = await openOAuth(req.cookies.get(OAUTH_COOKIE)?.value);
  if (p.get("error")) return fail(p.get("error")!);
  if (!saved || !p.get("code") || !safeEqual(p.get("state") ?? "", saved.state)) return fail("state mismatch");

  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: p.get("code")!,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${appUrl()}/api/auth/google/callback`,
      grant_type: "authorization_code",
      code_verifier: saved.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  })
    .then((r) => r.json() as Promise<{ id_token?: string; error?: string }>)
    .catch((e) => ({ error: String(e), id_token: undefined }));
  if (!token.id_token) return fail(token.error ?? "no id_token");

  let g;
  try {
    g = readIdToken(token.id_token, { clientId: process.env.GOOGLE_CLIENT_ID!, nonce: saved.nonce });
  } catch (e) {
    return fail((e as Error).message);
  }
  const res = await finishSignIn(appUrl(), { id: `g:${g.sub}`, email: g.email, name: g.name, picture: g.picture }, req.cookies.get(ANON_COOKIE)?.value, saved.next);
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth" });
  return res;
}
