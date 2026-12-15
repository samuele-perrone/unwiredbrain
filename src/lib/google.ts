import { hmac, safeEqual } from "./session";

/**
 * "Sign in with Google" for readers (OpenID Connect, authorization code + PKCE), no auth library.
 * Needs GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET (Google Cloud → APIs & Services → Credentials → OAuth client, type
 * Web application, redirect URI <APP_URL>/api/auth/google/callback). Until they're set, sign-in stays hidden.
 * Readers' sessions are a signed cookie, separate from the studio's.
 */
export const USER_COOKIE = "ub_user";
export const OAUTH_COOKIE = "ub_oauth";
export const ANON_COOKIE = "ub_anon";
export const EMAILS_ASKED_COOKIE = "ub_emails_asked";
const DAYS = 90;

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Test-only sign-in (Playwright): never available on Vercel. */
export const testLoginEnabled = () => process.env.UB_TEST_LOGIN === "1" && !process.env.VERCEL;

export const signInEnabled = () => googleConfigured() || testLoginEnabled();

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();

/** Cookie value for a signed-in reader: "<user id>.<expires>.<signature>". */
export async function createUserSession(userId: string, now = Date.now()) {
  const expires = now + DAYS * 864e5;
  const body = `${b64(userId)}.${expires}`;
  return { value: `${body}.${await hmac(`user:${body}`)}`, maxAge: DAYS * 86400 };
}

export async function readUserSession(value?: string, now = Date.now()): Promise<string | null> {
  const [id, expires, sig] = value?.split(".") ?? [];
  if (!id || !expires || !sig || !(Number(expires) > now)) return null;
  return safeEqual(sig, await hmac(`user:${id}.${expires}`)) ? unb64(id) : null;
}

/** Signed short-lived state for the round trip to Google (state, PKCE verifier, nonce, where to go back). */
export async function sealOAuth(data: { state: string; verifier: string; nonce: string; next: string }) {
  const body = b64(JSON.stringify(data));
  return `${body}.${await hmac(`oauth:${body}`)}`;
}

export async function openOAuth(value?: string): Promise<{ state: string; verifier: string; nonce: string; next: string } | null> {
  const [body, sig] = value?.split(".") ?? [];
  if (!body || !sig || !safeEqual(sig, await hmac(`oauth:${body}`))) return null;
  try {
    return JSON.parse(unb64(body));
  } catch {
    return null;
  }
}

/** Only paths on this site ("/starred"), never "//evil.com" or "https://…". */
export const safeNext = (next?: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : "/");

export const randomToken = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");

export async function pkceChallenge(verifier: string) {
  return Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))).toString("base64url");
}

export function authorizeUrl(o: { clientId: string; redirectUri: string; state: string; challenge: string; nonce: string }) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: o.state,
    code_challenge: o.challenge,
    code_challenge_method: "S256",
    nonce: o.nonce,
    prompt: "select_account",
  }).toString();
  return u.toString();
}

export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

/**
 * Reads the ID token Google returned from its token endpoint. It came straight from Google over TLS in exchange for
 * our client secret, so (per OpenID Connect) its claims are checked rather than its signature.
 */
export function readIdToken(idToken: string, o: { clientId: string; nonce: string; now?: number }): GoogleUser {
  const part = idToken.split(".")[1];
  if (!part) throw new Error("Bad ID token");
  const c = JSON.parse(unb64(part));
  const now = (o.now ?? Date.now()) / 1000;
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") throw new Error("Wrong issuer");
  if (c.aud !== o.clientId) throw new Error("Wrong audience");
  if (!(c.exp > now)) throw new Error("Expired");
  if (c.nonce !== o.nonce) throw new Error("Wrong nonce");
  if (!c.sub) throw new Error("No user");
  if (c.email && c.email_verified === false) throw new Error("Email not verified");
  return { sub: String(c.sub), email: String(c.email ?? ""), name: String(c.name ?? c.given_name ?? c.email ?? "Reader"), picture: c.picture };
}
