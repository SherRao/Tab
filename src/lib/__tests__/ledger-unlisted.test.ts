import { describe, expect, it } from "vitest";
import { itemSubtotals, unlistedAllocation, type LedgerExpense } from "../ledger";

const noGroups = () => [];

/** Ana (1) and Bo (2) split line 1; Cy (3) is on no line. */
function expense(totalCents: number, lineCents: number, taxCents = 0): LedgerExpense {
  return {
    id: 1,
    payerId: 1,
    taxCents,
    tipCents: 0,
    totalCents,
    splitMode: "itemized",
    lineItems: [{ id: 1, name: "Bread", amountCents: lineCents, participantIds: [1, 2] }],
    shares: [
      { participantId: 1, lineItemId: 1, weightType: "equal", weightValue: 1 },
      { participantId: 2, lineItemId: 1, weightType: "equal", weightValue: 1 },
    ],
  };
}

const ALL = [1, 2, 3];

describe("itemSubtotals", () => {
  it("sums each person's share of the line items", () => {
    const sub = itemSubtotals(expense(2200, 2000, 200), ALL, noGroups);
    expect([...sub]).toEqual([
      [1, 1000],
      [2, 1000],
      [3, 0],
    ]);
  });
});

describe("unlistedAllocation", () => {
  it("is empty when the lines, tax, and tip add up to the total", () => {
    const alloc = unlistedAllocation(expense(2200, 2000, 200), ALL, noGroups);
    expect([...alloc.values()]).toEqual([0, 0, 0]);
  });

  it("splits the gap in proportion to item subtotals, to the cent", () => {
    // 200 gap, Ana and Bo each subtotal 1000: 100 each. Cy has no items: 0.
    const alloc = unlistedAllocation(expense(2400, 2000, 200), ALL, noGroups);
    expect(alloc.get(1)).toBe(100);
    expect(alloc.get(2)).toBe(100);
    expect(alloc.get(3)).toBe(0);
  });

  it("keeps the rounding remainder so the shares sum to the gap exactly", () => {
    // 201 gap across 1000/1000: the cent that does not divide evenly is kept.
    const alloc = unlistedAllocation(expense(2401, 2000, 200), ALL, noGroups);
    expect((alloc.get(1) ?? 0) + (alloc.get(2) ?? 0)).toBe(201);
    expect(alloc.get(3)).toBe(0);
  });

  it("returns a negative share when the lines exceed the total", () => {
    // Lines 2000 against 1800: 200 comes back, 100 to each of Ana and Bo.
    const alloc = unlistedAllocation(expense(1800, 2000), ALL, noGroups);
    expect(alloc.get(1)).toBe(-100);
    expect(alloc.get(2)).toBe(-100);
    // Cy bears nothing; -0 and 0 are the same amount, so compare magnitudes.
    expect(alloc.get(3)).toBeCloseTo(0);
  });

  it("splits equally when no one has a subtotal to weight by", () => {
    // Every line is $0, so the whole 300 gap falls evenly on all three.
    const alloc = unlistedAllocation(expense(300, 0), ALL, noGroups);
    expect([alloc.get(1), alloc.get(2), alloc.get(3)]).toEqual([100, 100, 100]);
  });
});
