import { describe, expect, it } from "vitest";
import { computeConsumption, type LedgerExpense } from "../ledger";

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

const PEOPLE = [
  { id: 1, name: "Ana" },
  { id: 2, name: "Bo" },
  { id: 3, name: "Cy" },
];

/** Who bears the gap on a tab's only receipt, as the event page reads it. */
const unlisted = (receipt: LedgerExpense) =>
  computeConsumption(PEOPLE, [receipt]).splits[0].otherExtrasShareCents;

describe("a receipt's unlisted costs", () => {
  it("is empty when the lines, tax, and tip add up to the total", () => {
    const alloc = unlisted(expense(2200, 2000, 200));
    expect([...alloc.values()]).toEqual([0, 0, 0]);
  });

  it("splits the gap in proportion to item subtotals, to the cent", () => {
    // 200 gap, Ana and Bo each subtotal 1000: 100 each. Cy has no items: 0.
    const alloc = unlisted(expense(2400, 2000, 200));
    expect(alloc.get(1)).toBe(100);
    expect(alloc.get(2)).toBe(100);
    expect(alloc.get(3)).toBe(0);
  });

  it("keeps the rounding remainder so the shares sum to the gap exactly", () => {
    // 201 gap across 1000/1000: the cent that does not divide evenly is kept.
    const alloc = unlisted(expense(2401, 2000, 200));
    expect((alloc.get(1) ?? 0) + (alloc.get(2) ?? 0)).toBe(201);
    expect(alloc.get(3)).toBe(0);
  });

  it("returns a negative share when the lines exceed the total", () => {
    // Lines 2000 against 1800: 200 comes back, 100 to each of Ana and Bo.
    const alloc = unlisted(expense(1800, 2000));
    expect(alloc.get(1)).toBe(-100);
    expect(alloc.get(2)).toBe(-100);
    expect(alloc.get(3)).toBe(0);
  });

  it("splits equally when no one has a subtotal to weight by", () => {
    // Every line is $0, so the whole 300 gap falls evenly on all three.
    const alloc = unlisted(expense(300, 0));
    expect([alloc.get(1), alloc.get(2), alloc.get(3)]).toEqual([100, 100, 100]);
  });

  it("gives the spare cent to whoever is behind on the tab, matching the balances", () => {
    // Receipt 1's gap of 201 leaves Ana half a cent ahead, so Bo takes the
    // spare cent of receipt 2's gap.
    const { splits, otherExtrasShareCents } = computeConsumption(PEOPLE, [
      expense(2401, 2000, 200),
      { ...expense(2401, 2000, 200), id: 2 },
    ]);
    expect(splits.map((s) => [...s.otherExtrasShareCents.values()])).toEqual([
      [101, 100, 0],
      [100, 101, 0],
    ]);
    expect([...otherExtrasShareCents.values()]).toEqual([201, 201, 0]);
  });
});
