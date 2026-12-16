import { describe, expect, it } from "vitest";
import { computeNetBalances, simplifyDebts, type LedgerExpense } from "../ledger";
import { viewerTransfers } from "../viewer-transfers";

describe("viewerTransfers", () => {
  const toAna = { fromId: 1, toId: 2, amountCents: 1000 };
  const fromBen = { fromId: 3, toId: 1, amountCents: 400 };
  const others = { fromId: 3, toId: 2, amountCents: 50 };

  it("returns what the viewer pays", () => {
    expect(viewerTransfers([others, toAna], 1)).toEqual({ outgoing: [toAna], incoming: [] });
  });

  it("returns what the viewer is paid, to the cent", () => {
    // Ana is listed first, so she takes the remainder cent.
    const people = [
      { id: 2, name: "Ana" },
      { id: 3, name: "Ben" },
      { id: 1, name: "Viewer" },
    ];
    const receipt: LedgerExpense = {
      payerId: 1,
      taxCents: 0,
      tipCents: 0,
      totalCents: 1000,
      splitMode: "even",
      lineItems: [],
    };
    const transfers = simplifyDebts(computeNetBalances(people, [receipt]));
    expect(viewerTransfers(transfers, 1)).toEqual({
      outgoing: [],
      incoming: [
        { fromId: 2, toId: 1, amountCents: 334 },
        { fromId: 3, toId: 1, amountCents: 333 },
      ],
    });
  });

  it("returns both directions", () => {
    expect(viewerTransfers([toAna, others, fromBen], 1)).toEqual({
      outgoing: [toAna],
      incoming: [fromBen],
    });
  });

  it("returns nothing when no transfer involves the viewer", () => {
    expect(viewerTransfers([others], 1)).toEqual({ outgoing: [], incoming: [] });
  });
});
