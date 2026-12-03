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
  (await cookies()).set(SESSION_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge });
  redirect(next);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
