import "server-only";
import { readDB, updateDB } from "./store";
import { appUrl } from "./x";
import type { MetaAuth } from "./types";

/**
 * Facebook Page + Instagram (Business/Creator, linked to the Page) via Meta's Graph API.
 * Free. In Development mode the app works for its own admins (Sam) without App Review.
 */
const V = process.env.META_GRAPH_VERSION || "v27.0";
const GRAPH = `https://graph.facebook.com/${V}`;
export const META_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "business_management",
  "instagram_basic",
  "instagram_content_publish",
].join(",");

export const metaConfigured = () => Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
export const metaRedirectUri = () => `${appUrl()}/api/meta/callback`;

export function metaAuthorizeUrl(state: string) {
  // Facebook Login for Business can use a saved "configuration" (META_CONFIG_ID) instead of a scope list.
  const config = process.env.META_CONFIG_ID?.trim();
  const p = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: metaRedirectUri(),
    state,
    response_type: "code",
    ...(config ? { config_id: config, override_default_response_type: "true" } : { scope: META_SCOPES }),
  });
  return `https://www.facebook.com/${V}/dialog/oauth?${p}`;
}

async function graph<T>(path: string, params: Record<string, string> = {}, method: "GET" | "POST" = "GET"): Promise<T> {
  const url = new URL(path.startsWith("http") ? path : `${GRAPH}/${path.replace(/^\//, "")}`);
  const init: RequestInit = { method, signal: AbortSignal.timeout(20000) };
  if (method === "GET") for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  else init.body = new URLSearchParams(params);
  const res = await fetch(url, init);
  const json = await res.json();
  if (!res.ok || json.error) {
    const e = json.error ?? {};
    throw new Error(`Meta: ${e.error_user_msg || e.message || res.status}`);
  }
  return json as T;
}

/** OAuth callback: code → long-lived user token → the Page (and its Instagram account) to post as. */
export async function exchangeMetaCode(code: string): Promise<MetaAuth> {
  const id = process.env.META_APP_ID!;
  const secret = process.env.META_APP_SECRET!;
  const short = await graph<{ access_token: string }>("oauth/access_token", { client_id: id, client_secret: secret, redirect_uri: metaRedirectUri(), code });
  const long = await graph<{ access_token: string; expires_in?: number }>("oauth/access_token", {
    grant_type: "fb_exchange_token",
    client_id: id,
    client_secret: secret,
    fb_exchange_token: short.access_token,
  });
  const pages = await graph<{ data: { id: string; name: string; access_token: string }[] }>("me/accounts", {
    access_token: long.access_token,
    fields: "id,name,access_token",
  });
  if (!pages.data.length) throw new Error("No Facebook Page found. When logging in, tick the Unwired Brain Page.");
  // Prefer the Unwired Brain page if several are shared.
  const page = pages.data.find((p) => /unwired/i.test(p.name)) ?? pages.data[0];
  const ig = await graph<{ instagram_business_account?: { id: string } }>(page.id, { fields: "instagram_business_account", access_token: page.access_token });
  let igUsername: string | undefined;
  if (ig.instagram_business_account) {
    const u = await graph<{ username?: string }>(ig.instagram_business_account.id, { fields: "username", access_token: page.access_token });
    igUsername = u.username;
  }
  const auth: MetaAuth = {
    userToken: long.access_token,
    userTokenExpiresAt: long.expires_in ? Date.now() + long.expires_in * 1000 : undefined,
    pageId: page.id,
    pageName: page.name,
    // A Page token obtained with a long-lived user token doesn't expire.
    pageToken: page.access_token,
    igUserId: ig.instagram_business_account?.id,
    igUsername,
    connectedAt: new Date().toISOString(),
  };
  await updateDB((db) => {
    db.meta = auth;
  });
  return auth;
}

async function auth(): Promise<MetaAuth> {
  const { meta } = await readDB();
  if (!meta) throw new Error("Facebook and Instagram aren't connected yet. Connect them in Settings.");
  return meta;
}

/** Facebook Page post: text + link (Facebook builds the preview from the page's share card). */
export async function postToFacebook(message: string, link: string): Promise<{ id: string; url: string }> {
  const m = await auth();
  const r = await graph<{ id: string }>(`${m.pageId}/feed`, { message, link, access_token: m.pageToken }, "POST");
  const [pageId, postId] = r.id.split("_");
  return { id: r.id, url: `https://www.facebook.com/${pageId}/posts/${postId ?? r.id}` };
}

/** Instagram feed post: a public JPEG + caption. Two steps: create a container, wait until ready, publish. */
export async function postToInstagram(imageUrl: string, caption: string): Promise<{ id: string; url: string }> {
  const m = await auth();
  if (!m.igUserId) throw new Error("No Instagram account is linked to your Facebook Page. Link it in Instagram → Settings → Account type, then reconnect.");
  const container = await graph<{ id: string }>(`${m.igUserId}/media`, { image_url: imageUrl, caption, access_token: m.pageToken }, "POST");
  for (let i = 0; i < 10; i++) {
    const s = await graph<{ status_code?: string; status?: string }>(container.id, { fields: "status_code,status", access_token: m.pageToken });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram couldn't process the image (${s.status ?? s.status_code}).`);
    await new Promise((r) => setTimeout(r, 1500));
  }
  const published = await graph<{ id: string }>(`${m.igUserId}/media_publish`, { creation_id: container.id, access_token: m.pageToken }, "POST");
  const media = await graph<{ permalink?: string }>(published.id, { fields: "permalink", access_token: m.pageToken });
  return { id: published.id, url: media.permalink ?? `https://www.instagram.com/${m.igUsername ?? ""}` };
}
