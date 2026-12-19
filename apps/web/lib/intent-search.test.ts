import { describe, expect, it, vi } from "vitest";
import { matchShoppingIntent, type IntentRanker } from "./intent-search";

describe("shopping intent search", () => {
  it("matches a full shopping request using catalog terms when Qwen is unavailable", async () => {
    const results = await matchShoppingIntent("I need a foldable seat for two people for a weekend camping trip", async () => null);
    expect(results.engine).toBe("catalog");
    expect(results.matches[0]).toMatchObject({
      slug: "doba-d01027r32w6",
      priceLabel: "Test checkout price",
    });
    expect(results.matches[0]).not.toHaveProperty("sourceUrl");
  });

  it("checks the model-selected product type against catalog facts", async () => {
    const rank: IntentRanker = async (_query, candidates) => ({
      target: ["camp chair"],
      matches: candidates.filter(({ name }) => /Camping Chair|Hammock/.test(name)).map(({ id }) => ({ id, fact: 0 })),
    });
    const results = await matchShoppingIntent("I need a place to sit at camp.", rank);
    expect(results.engine).toBe("qwen");
    expect(results.matches.map(({ slug }) => slug)).toEqual(["doba-d01027r32w6"]);
    expect(results.matches[0].evidence).toContain("Two-Person Camping Chair");
  });

  it("excludes products over an explicit USD budget before calling the model", async () => {
    const rank = vi.fn();
    expect(await matchShoppingIntent("I need a camping chair under $5.", rank)).toEqual({
      engine: "catalog", maxPrice: "5.00", matches: [],
    });
    expect(rank).not.toHaveBeenCalled();
  });

  it("falls back when model output points to a nonexistent product", async () => {
    const results = await matchShoppingIntent("Help me organize clothes in my carry-on suitcase.", async () => ({
      target: ["packing cubes"], matches: [{ id: 500, fact: 0 }],
    }));
    expect(results.engine).toBe("catalog");
    expect(results.matches[0].slug).toBe("packing-cube-set");
  });

  it("does not show an unrelated product when the store does not carry the requested type", async () => {
    const rank: IntentRanker = async (_query, candidates) => ({
      target: ["espresso machine", "espresso maker"],
      matches: [{ id: candidates[0].id, fact: 0 }],
    });
    const results = await matchShoppingIntent("Looking for something to make espresso", rank);
    expect(results.matches).toEqual([]);
  });
});
