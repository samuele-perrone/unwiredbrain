import { NextResponse, connection } from "next/server";
import { appUrl } from "@/lib/x";
import { metaAuthorizeUrl, metaConfigured } from "@/lib/meta";

export async function GET() {
  await connection();
  if (!metaConfigured()) return NextResponse.redirect(`${appUrl()}/studio/settings?meta=missing`);
  const state = crypto.randomUUID();
  const res = NextResponse.redirect(metaAuthorizeUrl(state));
  res.cookies.set("meta_state", state, { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
