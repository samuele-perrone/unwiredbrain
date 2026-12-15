// Single-user studio session: a signed, expiring cookie. Web Crypto only, so proxy.ts can use it too.
export const SESSION_COOKIE = "ub_session";
const DAYS = 30;

export const authConfigured = () => Boolean(process.env.STUDIO_PASSWORD);

function secret(): string {
  return process.env.AUTH_SECRET || `ub:${process.env.STUDIO_PASSWORD ?? ""}`;
}

export async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Buffer.from(sig).toString("base64url");
}

export async function createSession(): Promise<{ value: string; maxAge: number }> {
  const expires = Date.now() + DAYS * 864e5;
  return { value: `${expires}.${await hmac(String(expires))}`, maxAge: DAYS * 86400 };
}

export async function verifySession(value?: string): Promise<boolean> {
  if (!value) return false;
  const [expires, sig] = value.split(".");
  if (!expires || !sig || Number(expires) < Date.now()) return false;
  return safeEqual(sig, await hmac(expires));
}

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Constant-time password check. */
export function passwordMatches(input: string): boolean {
  const pw = process.env.STUDIO_PASSWORD ?? "";
  if (!pw || input.length !== pw.length) return false;
  let diff = 0;
  for (let i = 0; i < pw.length; i++) diff |= pw.charCodeAt(i) ^ input.charCodeAt(i);
  return diff === 0;
}
