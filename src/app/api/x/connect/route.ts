import { NextResponse, connection } from "next/server";
import { appUrl, authorizeUrl, pkcePair, xConfigured } from "@/lib/x";

export async function GET() {
  await connection(); // per-request PKCE + state; never prerender
  if (!xConfigured()) return NextResponse.redirect(`${appUrl()}/studio/settings?x=missing`);
  const { verifier, challenge } = await pkcePair();
  const state = crypto.randomUUID();
  const res = NextResponse.redirect(authorizeUrl(state, challenge));
  const opts = { httpOnly: true, sameSite: "lax" as const, maxAge: 600, path: "/" };
  res.cookies.set("x_verifier", verifier, opts);
  res.cookies.set("x_state", state, opts);
  return res;
}
