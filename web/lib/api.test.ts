import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STARTING_CASH_CENTS } from "./account";
import { placeTrade } from "./api";

const idempotencyKey = crypto.randomUUID();

const fetchMock = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("placeTrade", () => {
  it("returns result ok on first attempt", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        account: { holdings: {}, cashCents: STARTING_CASH_CENTS, trades: [] },
      }),
    );
    const result = await placeTrade("buy", "AAPL", 10, idempotencyKey);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(result.ok).toBe(true);
  });

  it.each([
    { failures: 1, advanceMs: 500, calls: 2 },
    { failures: 2, advanceMs: 1000, calls: 3 },
  ])("succeeds after $failures failed attempts with no response", async ({
    failures,
    advanceMs,
    calls,
  }) => {
    while (failures--) {
      fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    }
    fetchMock.mockResolvedValueOnce(
      Response.json({
        account: { holdings: {}, cashCents: STARTING_CASH_CENTS, trades: [] },
      }),
    );

    const resultPromise = placeTrade("buy", "AAPL", 10, idempotencyKey);
    await vi.advanceTimersByTimeAsync(advanceMs);
    const result = await resultPromise;
    expect(
      fetchMock.mock.calls.map(
        ([, init]) => JSON.parse(init.body).idempotencyKey,
      ),
    ).toEqual(Array(calls).fill(idempotencyKey));
    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
  });

  it("quits after a third attempt without a response", async () => {
    for (let i = 0; i < 3; i++) {
      fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    }
    const resultPromise = placeTrade("buy", "AAPL", 10, idempotencyKey);
    await vi.advanceTimersByTimeAsync(1000);
    const result = await resultPromise;
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result.ok).toBe(false);
  });
});
