import { describe, expect, it } from "vitest";
import { assertValidShares, checkTotalShares, type TotalShare } from "../share-rules";

const equal = (): TotalShare => ({ weightType: "equal", weightValue: 10000 });
const pct = (bp: number): TotalShare => ({ weightType: "percent", weightValue: bp });
const amt = (cents: number): TotalShare => ({ weightType: "amount", weightValue: cents });

describe("checkTotalShares", () => {
  it("accepts no shares and all-equal shares", () => {
    expect(checkTotalShares([], 4000)).toBeNull();
    expect(checkTotalShares([equal(), equal()], 4000)).toBeNull();
  });

  // The 3.7 regression: the editor allowed this and the server threw
  // "Amount shares must sum to total", though the ledger handles it.
  it("accepts a fixed amount with the rest split equally", () => {
    expect(checkTotalShares([amt(1000), equal(), equal()], 4000)).toBeNull();
  });

  it("accepts a fixed amount with percents splitting the remainder", () => {
    expect(checkTotalShares([amt(1000), pct(6000), pct(4000)], 4000)).toBeNull();
  });

  it("accepts fixed amounts that cover the total exactly", () => {
    expect(checkTotalShares([amt(2500), amt(1500)], 4000)).toBeNull();
  });

  it("rejects fixed amounts over the total", () => {
    expect(checkTotalShares([amt(3000), amt(2000), equal()], 4000)).toEqual({
      kind: "amount_over",
      sumCents: 5000,
      totalCents: 4000,
    });
  });

  it("rejects fixed amounts short of the total when nobody takes the rest", () => {
    expect(checkTotalShares([amt(2500), amt(1000)], 4000)).toEqual({
      kind: "amount_under",
      sumCents: 3500,
      totalCents: 4000,
    });
  });

  it("rejects percents that do not total 100%", () => {
    expect(checkTotalShares([pct(6000), pct(3000)], 4000)).toEqual({
      kind: "percent_not_100",
      sumBasisPoints: 9000,
      afterFixedAmounts: false,
    });
    expect(checkTotalShares([amt(1000), pct(6000)], 4000)).toEqual({
      kind: "percent_not_100",
      sumBasisPoints: 6000,
      afterFixedAmounts: true,
    });
  });

  // The ledger weighs an equal share as 100%, so this would silently become
  // 50/100/100 rather than the 50/25/25 the person meant.
  it("rejects percent mixed with equal", () => {
    expect(checkTotalShares([pct(5000), equal(), equal()], 4000)).toEqual({
      kind: "percent_mixed_with_equal",
    });
    expect(checkTotalShares([pct(10000), equal()], 4000)).toEqual({
      kind: "percent_mixed_with_equal",
    });
  });
});

describe("assertValidShares", () => {
  it("passes a valid whole-expense split", () => {
    expect(() =>
      assertValidShares(
        [
          { participantId: 1, weightType: "amount", weightValue: 1000 },
          { participantId: 2, weightType: "equal", weightValue: 10000 },
          { groupId: 7, weightType: "equal", weightValue: 10000 },
        ],
        4000,
        0,
      ),
    ).not.toThrow();
  });

  it("keeps the existing assertion message for bad percents", () => {
    expect(() =>
      assertValidShares(
        [
          { participantId: 1, weightType: "percent", weightValue: 6000 },
          { participantId: 2, weightType: "percent", weightValue: 3000 },
        ],
        10000,
        0,
      ),
    ).toThrow("Percent shares must sum to 100%");
  });

  it("accepts rounded per-unit percents on a line item", () => {
    expect(() =>
      assertValidShares(
        [1, 2, 3].map((participantId) => ({
          participantId,
          itemIndex: 0,
          weightType: "percent" as const,
          weightValue: 3333,
        })),
        3000,
        1,
      ),
    ).not.toThrow();
  });

  it("validates item-level shares separately from whole-expense shares", () => {
    // Two items each at 100% must not be summed into a 200% total-level check.
    expect(() =>
      assertValidShares(
        [
          { participantId: 1, itemIndex: 0, weightType: "percent", weightValue: 10000 },
          { participantId: 1, itemIndex: 1, weightType: "percent", weightValue: 10000 },
        ],
        3000,
        2,
      ),
    ).not.toThrow();
  });

  it("rejects an item index outside the payload", () => {
    expect(() =>
      assertValidShares(
        [{ participantId: 1, itemIndex: 2, weightType: "equal", weightValue: 10000 }],
        3000,
        2,
      ),
    ).toThrow("line item that is not in this expense");
  });

  it("rejects a raw lineItemId from the client", () => {
    expect(() =>
      assertValidShares(
        [{ participantId: 1, lineItemId: 99, weightType: "equal", weightValue: 10000 }],
        3000,
        1,
      ),
    ).toThrow("by itemIndex");
  });

  it("rejects fixed amounts, mixed types, and all-zero weights on a line item", () => {
    expect(() =>
      assertValidShares(
        [{ participantId: 1, itemIndex: 0, weightType: "amount", weightValue: 500 }],
        3000,
        1,
      ),
    ).toThrow("cannot be fixed amounts");
    expect(() =>
      assertValidShares(
        [
          { participantId: 1, itemIndex: 0, weightType: "percent", weightValue: 5000 },
          { participantId: 2, itemIndex: 0, weightType: "equal", weightValue: 10000 },
        ],
        3000,
        1,
      ),
    ).toThrow("same weight type");
    expect(() =>
      assertValidShares(
        [{ participantId: 1, itemIndex: 0, weightType: "percent", weightValue: 0 }],
        3000,
        1,
      ),
    ).toThrow("carry some weight");
  });

  it("rejects shares that name neither or both of participant and group", () => {
    expect(() => assertValidShares([{ weightType: "equal", weightValue: 10000 }], 3000, 0)).toThrow(
      "exactly one participant or group",
    );
    expect(() =>
      assertValidShares(
        [{ participantId: 1, groupId: 2, weightType: "equal", weightValue: 10000 }],
        3000,
        0,
      ),
    ).toThrow("exactly one participant or group");
  });
});
