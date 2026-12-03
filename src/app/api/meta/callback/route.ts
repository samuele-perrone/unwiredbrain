import { NextRequest, NextResponse } from "next/server";
import { appUrl } from "@/lib/x";
import { exchangeMetaCode } from "@/lib/meta";

export async function GET(req: NextRequest) {
  const settings = `${appUrl()}/studio/settings`;
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const err = req.nextUrl.searchParams.get("error_description") || req.nextUrl.searchParams.get("error");
  let target: string;
  if (err) target = `${settings}?meta=error&msg=${encodeURIComponent(err)}`;
  else if (!code || state !== req.cookies.get("meta_state")?.value)
    target = `${settings}?meta=error&msg=${encodeURIComponent("The login session expired or was opened on a different address. Try again from unwiredbrain.com/studio.")}`;
  else {
    try {
      await exchangeMetaCode(code);
      target = `${settings}?meta=connected`;
    } catch (e) {
      target = `${settings}?meta=error&msg=${encodeURIComponent(e instanceof Error ? e.message : "Unknown error")}`;
    }
  }
  const res = NextResponse.redirect(target);
  res.cookies.delete("meta_state");
  return res;
}
