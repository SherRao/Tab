import { describe, expect, it } from "vitest";
import { computeNetBalances, simplifyDebts, type LedgerExpense } from "../ledger";
import { isViewerPaid, payableRecipientIds, viewerTransfers } from "../viewer-transfers";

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

describe("payableRecipientIds", () => {
  const transfers = [
    { fromId: 1, toId: 2, amountCents: 1000 },
    { fromId: 1, toId: 4, amountCents: 200 },
    { fromId: 3, toId: 1, amountCents: 400 },
    { fromId: 3, toId: 5, amountCents: 50 },
  ];

  it("returns only the people the viewer pays", () => {
    expect(payableRecipientIds(transfers, 1, false)).toEqual([2, 4]);
    expect(payableRecipientIds(transfers, 3, false)).toEqual([1, 5]);
  });

  it("returns nobody for a viewer who is only paid, or in no transfer", () => {
    expect(payableRecipientIds(transfers, 2, false)).toEqual([]);
    expect(payableRecipientIds(transfers, 9, false)).toEqual([]);
  });

  it("returns nobody for a viewer who isn't on the tab", () => {
    expect(payableRecipientIds(transfers, null, false)).toEqual([]);
  });

  it("returns nobody on a draft", () => {
    expect(payableRecipientIds(transfers, 1, true)).toEqual([]);
  });
});

describe("isViewerPaid", () => {
  const toViewer = { fromId: 3, toId: 1, amountCents: 333 };
  const fromViewer = { fromId: 1, toId: 2, amountCents: 1000 };

  it("is true for a viewer who is paid, whether or not they also pay", () => {
    expect(isViewerPaid([toViewer], 1, false)).toBe(true);
    expect(isViewerPaid([fromViewer, toViewer], 1, false)).toBe(true);
  });

  it("is false for a viewer who only pays, or is in no transfer", () => {
    expect(isViewerPaid([fromViewer], 1, false)).toBe(false);
    expect(isViewerPaid([toViewer], 9, false)).toBe(false);
    expect(isViewerPaid([], 1, false)).toBe(false);
  });

  it("is false on a draft, and for a viewer who isn't on the tab", () => {
    expect(isViewerPaid([toViewer], 1, true)).toBe(false);
    expect(isViewerPaid([toViewer], null, false)).toBe(false);
  });
});
