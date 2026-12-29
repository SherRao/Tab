import { describe, expect, it } from "vitest";
import { summarizeTab, tabStanding } from "../tab-summary";
import { groupMemberLookupFor, toLedgerExpenses } from "../ledger-input";
import type { ExpenseWithItems } from "../queries";

const now = new Date("2026-12-01T00:00:00Z");

function expenseRow(
  id: number,
  payerId: number,
  totalCents: number,
  opts: {
    splitMode?: "itemized" | "even";
    taxCents?: number;
    items?: { id: number; amountCents: number }[];
    shares?: {
      participantId?: number;
      groupId?: number;
      lineItemId?: number;
      weightType?: "equal" | "percent" | "amount";
      weightValue?: number;
    }[];
  } = {},
): ExpenseWithItems {
  return {
    expense: {
      id,
      eventId: 1,
      payerId,
      description: null,
      taxCents: opts.taxCents ?? 0,
      tipCents: 0,
      totalCents,
      splitMode: opts.splitMode ?? "even",
      occurredOn: null,
      occurredTime: null,
      createdAt: now,
    },
    items: (opts.items ?? []).map((i) => ({
      item: {
        id: i.id,
        expenseId: id,
        name: `item ${i.id}`,
        amountCents: i.amountCents,
        quantity: 0,
      },
      participantIds: [],
      groupIds: [],
      participantQuantities: {},
    })),
    shares: (opts.shares ?? []).map((s, n) => ({
      id: id * 100 + n,
      expenseId: id,
      participantId: s.participantId ?? null,
      groupId: s.groupId ?? null,
      lineItemId: s.lineItemId ?? null,
      weightType: s.weightType ?? "equal",
      weightValue: s.weightValue ?? 1,
      quantity: null,
      createdAt: now,
    })),
  };
}

const people = [
  { id: 1, name: "Viewer", userId: 10 },
  { id: 2, name: "Friend", userId: 20 },
  { id: 3, name: "Guest", userId: null },
];

describe("summarizeTab", () => {
  it("sums receipt totals and nets the viewer with the rounding remainder", () => {
    // 1000 split three ways is 334 / 333 / 333; the viewer, listed first, takes the extra cent.
    const summary = summarizeTab({
      participants: people,
      expenses: [
        expenseRow(1, 1, 1000, {
          shares: [{ participantId: 1 }, { participantId: 2 }, { participantId: 3 }],
        }),
        expenseRow(2, 2, 250, { shares: [{ participantId: 1 }] }),
      ],
      groups: [],
      payments: [],
      viewerUserId: 10,
    });
    expect(summary).toEqual({ totalCents: 1250, viewerNetCents: 1000 - 334 - 250 });
  });

  it("counts payments and resolves group shares through the groups", () => {
    const summary = summarizeTab({
      participants: people,
      expenses: [
        expenseRow(1, 2, 1001, {
          splitMode: "itemized",
          items: [{ id: 7, amountCents: 1001 }],
          shares: [{ groupId: 5, lineItemId: 7 }],
        }),
      ],
      groups: [{ id: 5, name: "Pair", memberIds: [1, 2] }],
      payments: [{ fromParticipantId: 1, toParticipantId: 2, amountCents: 200 }],
      viewerUserId: 10,
    });
    // Viewer had 501 of the 1001 item and has paid 200 back: owes 301.
    expect(summary).toEqual({ totalCents: 1001, viewerNetCents: -301 });
  });

  it("reports zero for a participant with nothing to settle", () => {
    expect(
      summarizeTab({
        participants: people,
        expenses: [],
        groups: [],
        payments: [],
        viewerUserId: 20,
      }),
    ).toEqual({ totalCents: 0, viewerNetCents: 0 });
  });

  it("returns a null balance when the viewer isn't a participant", () => {
    const summary = summarizeTab({
      participants: people,
      expenses: [expenseRow(1, 2, 999)],
      groups: [],
      payments: [],
      viewerUserId: 99,
    });
    expect(summary).toEqual({ totalCents: 999, viewerNetCents: null });
  });
});

describe("tabStanding", () => {
  // 1000 split three ways is 334 / 333 / 333, so the friend and the guest owe 333 each.
  const dinner = expenseRow(1, 1, 1000, {
    shares: [{ participantId: 1 }, { participantId: 2 }, { participantId: 3 }],
  });
  const after = (friendCents: number, guestCents: number) =>
    tabStanding({
      participants: people,
      expenses: [dinner],
      groups: [],
      payments: [
        { fromParticipantId: 2, toParticipantId: 1, amountCents: friendCents },
        { fromParticipantId: 3, toParticipantId: 1, amountCents: guestCents },
      ],
    });

  it("is even only once the last cent is paid", () => {
    expect(after(333, 333)).toEqual({ hasReceipts: true, hasUnpaid: false });
    expect(after(333, 332)).toEqual({ hasReceipts: true, hasUnpaid: true });
  });

  it("has nothing unpaid on an empty tab", () => {
    expect(tabStanding({ participants: people, expenses: [], groups: [], payments: [] })).toEqual({
      hasReceipts: false,
      hasUnpaid: false,
    });
  });
});

describe("ledger input helpers", () => {
  it("maps stored nulls to undefined ledger fields", () => {
    const [ledger] = toLedgerExpenses([
      expenseRow(1, 1, 500, {
        shares: [{ participantId: 2, weightType: "amount", weightValue: 500 }],
      }),
    ]);
    expect(ledger.description).toBeUndefined();
    expect(ledger.shares).toEqual([
      {
        participantId: 2,
        groupId: undefined,
        lineItemId: undefined,
        weightType: "amount",
        weightValue: 500,
      },
    ]);
  });

  it("looks up group members and returns none for an unknown group", () => {
    const lookup = groupMemberLookupFor([{ id: 5, name: "Pair", memberIds: [1, 2] }]);
    expect(lookup(5)).toEqual([1, 2]);
    expect(lookup(6)).toEqual([]);
  });
});
