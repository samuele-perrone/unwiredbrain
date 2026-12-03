import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSession, passwordMatches, verifySession } from "@/lib/session";

describe("studio session", () => {
  beforeEach(() => {
    process.env.STUDIO_PASSWORD = "correct horse";
    process.env.AUTH_SECRET = "test-secret";
  });
  afterEach(() => {
    delete process.env.STUDIO_PASSWORD;
    delete process.env.AUTH_SECRET;
  });

  it("accepts only the right password", () => {
    expect(passwordMatches("correct horse")).toBe(true);
    expect(passwordMatches("correct hors")).toBe(false);
    expect(passwordMatches("")).toBe(false);
  });
  it("a fresh session cookie verifies", async () => {
    const { value } = await createSession();
    expect(await verifySession(value)).toBe(true);
  });
  it("a tampered or expired cookie is rejected", async () => {
    const { value } = await createSession();
    const [exp, sig] = value.split(".");
    expect(await verifySession(`${Number(exp) + 1}.${sig}`)).toBe(false);
    expect(await verifySession(`1.${sig}`)).toBe(false);
    expect(await verifySession(undefined)).toBe(false);
  });
  it("a cookie signed with another secret is rejected", async () => {
    const { value } = await createSession();
    process.env.AUTH_SECRET = "other";
    expect(await verifySession(value)).toBe(false);
  });
});
