import { NextRequest, NextResponse } from "next/server";
import { appUrl, exchangeCode } from "@/lib/x";

export async function GET(req: NextRequest) {
  const settings = `${appUrl()}/studio/settings`;
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const denied = req.nextUrl.searchParams.get("error");
  const verifier = req.cookies.get("x_verifier")?.value;
  const expected = req.cookies.get("x_state")?.value;

  let target: string;
  if (denied) target = `${settings}?x=error&msg=${encodeURIComponent("You cancelled the X login.")}`;
  else if (!code || !verifier || state !== expected)
    target = `${settings}?x=error&msg=${encodeURIComponent("The login session expired or was opened on a different address. Open the app at APP_URL and try again.")}`;
  else {
    try {
      await exchangeCode(code, verifier);
      target = `${settings}?x=connected`;
    } catch (e) {
      target = `${settings}?x=error&msg=${encodeURIComponent(e instanceof Error ? e.message : "Unknown error")}`;
    }
  }
  const res = NextResponse.redirect(target);
  res.cookies.delete("x_verifier");
  res.cookies.delete("x_state");
  return res;
}
