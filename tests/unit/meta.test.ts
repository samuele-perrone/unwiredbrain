import { afterEach, describe, expect, it } from "vitest";
import { META_SCOPES, metaAuthorizeUrl } from "@/lib/meta";

describe("Meta login URL", () => {
  afterEach(() => {
    delete process.env.META_CONFIG_ID;
  });
  process.env.META_APP_ID = "123";
  process.env.APP_URL = "https://unwiredbrain.com";

  it("asks for the posting permissions and comes back to the studio", () => {
    const u = new URL(metaAuthorizeUrl("state-1"));
    expect(u.hostname).toBe("www.facebook.com");
    expect(u.searchParams.get("client_id")).toBe("123");
    expect(u.searchParams.get("redirect_uri")).toBe("https://unwiredbrain.com/api/meta/callback");
    expect(u.searchParams.get("scope")).toBe(META_SCOPES);
    expect(META_SCOPES).toContain("pages_manage_posts");
    expect(META_SCOPES).toContain("instagram_content_publish");
  });

  it("uses a Login for Business configuration when one is set", () => {
    process.env.META_CONFIG_ID = "cfg-9";
    const u = new URL(metaAuthorizeUrl("s"));
    expect(u.searchParams.get("config_id")).toBe("cfg-9");
    expect(u.searchParams.get("scope")).toBeNull();
  });
});
