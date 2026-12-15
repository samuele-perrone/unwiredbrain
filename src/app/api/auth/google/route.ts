import { NextResponse, type NextRequest } from "next/server";
import { OAUTH_COOKIE, authorizeUrl, googleConfigured, pkceChallenge, randomToken, safeNext, sealOAuth } from "@/lib/google";
import { appUrl } from "@/lib/x";

// Step 1 of "Sign in with Google": remember state + PKCE verifier + nonce in a 10-minute signed cookie, go to Google.
export async function GET(req: NextRequest) {
  if (!googleConfigured()) return new NextResponse("Google sign-in isn't set up yet.", { status: 503 });
  const state = randomToken();
  const verifier = randomToken();
  const nonce = randomToken();
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const res = NextResponse.redirect(
    authorizeUrl({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      redirectUri: `${appUrl()}/api/auth/google/callback`,
      state,
      challenge: await pkceChallenge(verifier),
      nonce,
    }),
  );
  res.cookies.set(OAUTH_COOKIE, await sealOAuth({ state, verifier, nonce, next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_URL ?? "").startsWith("https://"),
    path: "/api/auth",
    maxAge: 600,
  });
  return res;
}
