import "server-only";
import { readDB, updateDB } from "./store";
import type { XAuth } from "./types";

const AUTH_URL = "https://x.com/i/oauth2/authorize";
const TOKEN_URL = "https://api.x.com/2/oauth2/token";
const API = "https://api.x.com/2";
export const X_SCOPES = "tweet.read tweet.write users.read offline.access";

export const xConfigured = () => Boolean(process.env.X_CLIENT_ID);
export const appUrl = () => (process.env.APP_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
export const redirectUri = () => `${appUrl()}/api/x/callback`;

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString("base64url");

export async function pkcePair() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  return { verifier, challenge };
}

export function authorizeUrl(state: string, challenge: string) {
  const p = new URLSearchParams({
    response_type: "code",
    client_id: process.env.X_CLIENT_ID!,
    redirect_uri: redirectUri(),
    scope: X_SCOPES,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `${AUTH_URL}?${p}`;
}

function tokenHeaders(): HeadersInit {
  const h: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (process.env.X_CLIENT_SECRET) {
    h.authorization = "Basic " + Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString("base64");
  }
  return h;
}

async function tokenRequest(body: Record<string, string>): Promise<XAuth> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: tokenHeaders(),
    body: new URLSearchParams({ client_id: process.env.X_CLIENT_ID!, ...body }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`X token error: ${json.error_description ?? json.error ?? res.status}`);
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + (json.expires_in ?? 7200) * 1000 - 60_000,
  };
}

export async function exchangeCode(code: string, verifier: string) {
  const auth = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier });
  const me = await fetch(`${API}/users/me`, { headers: { authorization: `Bearer ${auth.accessToken}` } }).then((r) => r.json());
  auth.username = me?.data?.username;
  await updateDB((db) => {
    db.x = auth;
  });
  return auth;
}

async function accessToken(): Promise<string> {
  const { x } = await readDB();
  if (!x) throw new Error("X isn't connected yet. Connect it in Settings.");
  if (Date.now() < x.expiresAt) return x.accessToken;
  if (!x.refreshToken) throw new Error("Your X login expired. Reconnect it in Settings.");
  const fresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: x.refreshToken });
  fresh.username = x.username;
  fresh.refreshToken ??= x.refreshToken;
  await updateDB((db) => {
    db.x = fresh;
  });
  return fresh.accessToken;
}

export async function postToX(text: string, quoteTweetId?: string): Promise<{ id: string; url: string }> {
  const token = await accessToken();
  const res = await fetch(`${API}/tweets`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(quoteTweetId ? { text, quote_tweet_id: quoteTweetId } : { text }),
  });
  const json = await res.json();
  if (!res.ok) {
    const detail = json.detail ?? json.title ?? json.errors?.[0]?.message ?? `status ${res.status}`;
    if (/credit|payment|billing|spend/i.test(detail))
      throw new Error("X API credits are used up, so X wasn't posted. Use “Open in X” to post it for free from the X app.");
    throw new Error(`X rejected the post: ${detail}`);
  }
  const { x } = await readDB();
  const id = json.data.id as string;
  return { id, url: `https://x.com/${x?.username ?? "i"}/status/${id}` };
}

