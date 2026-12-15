import { NextResponse, type NextRequest } from "next/server";
import { ANON_COOKIE, safeNext, testLoginEnabled } from "@/lib/google";
import { appUrl } from "@/lib/x";
import { finishSignIn } from "../signin";

// Playwright only (UB_TEST_LOGIN=1, never on Vercel): sign in as a fake Google user without going to Google.
export async function GET(req: NextRequest) {
  if (!testLoginEnabled()) return new NextResponse("Not found", { status: 404 });
  const name = req.nextUrl.searchParams.get("name") || "Test Reader";
  const id = `g:test-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return finishSignIn(appUrl(), { id, email: `${id.slice(2)}@example.com`, name }, req.cookies.get(ANON_COOKIE)?.value, safeNext(req.nextUrl.searchParams.get("next")));
}
