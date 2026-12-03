import { describe, expect, it } from "vitest";
import { fallbackClean } from "@/lib/ai";

describe("Clean with AI fallback (no key)", () => {
  it("fixes spacing before punctuation, capitalises and ends the sentence", () => {
    expect(fallbackClean("well done , i think  so").cleaned).toBe("Well done, I think so.");
  });
  it("keeps strong language as written", () => {
    expect(fallbackClean("Thank you idiots!").cleaned).toBe("Thank you idiots!");
  });
});
