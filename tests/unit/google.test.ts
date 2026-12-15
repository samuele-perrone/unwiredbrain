import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { authorizeUrl, createUserSession, openOAuth, readIdToken, readUserSession, safeNext, sealOAuth, testLoginEnabled } from "@/lib/google";
import { createSession, verifySession } from "@/lib/session";

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (claims: object) => `${b64({ alg: "RS256" })}.${b64(claims)}.sig`;
const good = { iss: "https://accounts.google.com", aud: "client-1", exp: Date.now() / 1000 + 600, nonce: "n1", sub: "123", email: "a@b.com", email_verified: true, name: "Ann" };

describe("reader sign-in", () => {
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
  });
  afterEach(() => {
    delete process.env.AUTH_SECRET;
    delete process.env.UB_TEST_LOGIN;
    delete process.env.VERCEL;
  });

  it("a reader session round-trips and can't be tampered with", async () => {
    const { value } = await createUserSession("g:123");
    expect(await readUserSession(value)).toBe("g:123");
    const [, exp, sig] = value.split(".");
    expect(await readUserSession(`${Buffer.from("g:999").toString("base64url")}.${exp}.${sig}`)).toBeNull();
    expect(await readUserSession(value, Date.now() + 91 * 864e5)).toBeNull(); // expired
    expect(await readUserSession(undefined)).toBeNull();
  });

  it("reader and studio cookies can't be swapped", async () => {
    const reader = await createUserSession("g:123");
    const studio = await createSession();
    expect(await verifySession(reader.value)).toBe(false);
    expect(await readUserSession(studio.value)).toBeNull();
  });

  it("the OAuth round-trip cookie is signed", async () => {
    const sealed = await sealOAuth({ state: "s", verifier: "v", nonce: "n", next: "/starred" });
    expect(await openOAuth(sealed)).toEqual({ state: "s", verifier: "v", nonce: "n", next: "/starred" });
    expect(await openOAuth(`${b64({ state: "evil" })}.${sealed.split(".")[1]}`)).toBeNull();
  });

  it("only sends people back to pages on this site", () => {
    expect(safeNext("/starred")).toBe("/starred");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });

  it("asks Google for the basic profile with PKCE", () => {
    const u = new URL(authorizeUrl({ clientId: "c", redirectUri: "https://unwiredbrain.com/api/auth/google/callback", state: "s", challenge: "ch", nonce: "n" }));
    expect(u.origin).toBe("https://accounts.google.com");
    expect(u.searchParams.get("scope")).toBe("openid email profile");
    expect(u.searchParams.get("code_challenge_method")).toBe("S256");
    expect(u.searchParams.get("redirect_uri")).toBe("https://unwiredbrain.com/api/auth/google/callback");
  });

  it("checks the ID token's issuer, audience, expiry, nonce and verified email", () => {
    expect(readIdToken(token(good), { clientId: "client-1", nonce: "n1" })).toEqual({ sub: "123", email: "a@b.com", name: "Ann", picture: undefined });
    expect(() => readIdToken(token({ ...good, iss: "https://evil.com" }), { clientId: "client-1", nonce: "n1" })).toThrow(/issuer/);
    expect(() => readIdToken(token({ ...good, aud: "other" }), { clientId: "client-1", nonce: "n1" })).toThrow(/audience/);
    expect(() => readIdToken(token({ ...good, exp: 1 }), { clientId: "client-1", nonce: "n1" })).toThrow(/Expired/);
    expect(() => readIdToken(token(good), { clientId: "client-1", nonce: "other" })).toThrow(/nonce/);
    expect(() => readIdToken(token({ ...good, email_verified: false }), { clientId: "client-1", nonce: "n1" })).toThrow(/verified/);
  });

  it("test sign-in never works on Vercel", () => {
    process.env.UB_TEST_LOGIN = "1";
    expect(testLoginEnabled()).toBe(true);
    process.env.VERCEL = "1";
    expect(testLoginEnabled()).toBe(false);
  });
});
