"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, createSession, passwordMatches } from "@/lib/session";

export async function login(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const raw = String(formData.get("next") ?? "/studio");
  const next = raw.startsWith("/studio") ? raw : "/studio"; // only redirect inside the studio
  if (!passwordMatches(password)) redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  const { value, maxAge } = await createSession();
  // Secure-only when the site is served over HTTPS (production). Browsers like WebKit on Linux drop
  // Secure cookies on plain http://127.0.0.1, which would break local and CI testing.
  const secure = (process.env.APP_URL ?? "").startsWith("https://");
  (await cookies()).set(SESSION_COOKIE, value, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge });
  redirect(next);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
