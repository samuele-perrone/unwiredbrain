import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, authConfigured, verifySession } from "./session";

/**
 * Server actions can be invoked by POSTing to any path, so proxy.ts alone doesn't protect them.
 * Every studio action calls this first.
 */
export async function requireStudio(): Promise<void> {
  if (!authConfigured()) {
    if (process.env.VERCEL_ENV) throw new Error("Studio is locked: set STUDIO_PASSWORD in the Vercel project.");
    return; // local dev without a password
  }
  if (!(await verifySession((await cookies()).get(SESSION_COOKIE)?.value))) throw new Error("Please sign in again.");
}
