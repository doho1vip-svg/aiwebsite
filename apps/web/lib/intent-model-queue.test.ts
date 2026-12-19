import { describe, expect, it } from "vitest";
import { acceptRelayRequest, claimIntentJob, finishIntentJob, rankWithRelay } from "./intent-model-queue";

describe("storefront search relay", () => {
  it("rejects stale and replayed requests", () => {
    expect(acceptRelayRequest(70_000, "a", 100_001)).toBe(false);
    expect(acceptRelayRequest(100_002, "a", 100_001)).toBe(true);
    expect(acceptRelayRequest(100_003, "a", 100_001)).toBe(false);
  });

  it("uses catalog fallback before connection and only lets the claimed job complete once", async () => {
    const candidates = [{ id: 1, name: "Ceramic mug", facts: ["Color: blue"] }];
    await expect(rankWithRelay("a blue mug", candidates)).resolves.toBeNull();
    const waiting = claimIntentJob(new AbortController().signal);
    const ranking = rankWithRelay("a blue mug", candidates);
    const job = await waiting;
    expect(job).toMatchObject({ query: "a blue mug", candidates });
    expect(job).not.toBeNull();
    await expect(rankWithRelay("another mug", candidates)).resolves.toBeNull();
    expect(finishIntentJob("another-job", null)).toBe(false);
    const result = { target: ["mug"], matches: [{ id: 1, fact: 0 }] };
    expect(finishIntentJob(job!.id, result)).toBe(true);
    expect(finishIntentJob(job!.id, result)).toBe(false);
    await expect(ranking).resolves.toEqual(result);
  });
});
