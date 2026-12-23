import { describe, expect, it } from "vitest";
import { buildItemShares } from "../item-shares";
import { computeConsumption } from "../ledger";

describe("buildItemShares", () => {
  it("splits a per-unit line by units and keeps each unit count", () => {
    expect(
      buildItemShares([
        { participantIds: [1, 2], quantity: 3, participantQuantities: { 1: 2, 2: 1 } },
      ]),
    ).toEqual([
      { participantId: 1, itemIndex: 0, weightType: "percent", weightValue: 6667, quantity: 2 },
      { participantId: 2, itemIndex: 0, weightType: "percent", weightValue: 3333, quantity: 1 },
    ]);
  });

  it("records an assignee with no units as 0 units and 0 weight", () => {
    expect(
      buildItemShares([{ participantIds: [1, 2], quantity: 3, participantQuantities: { 1: 3 } }]),
    ).toEqual([
      { participantId: 1, itemIndex: 0, weightType: "percent", weightValue: 10000, quantity: 3 },
      { participantId: 2, itemIndex: 0, weightType: "percent", weightValue: 0, quantity: 0 },
    ]);
  });

  it("splits a line without a quantity equally, with no units", () => {
    expect(
      buildItemShares([{ participantIds: [1, 2], quantity: 0, participantQuantities: {} }]),
    ).toEqual([
      { participantId: 1, itemIndex: 0, weightType: "equal", weightValue: 10000 },
      { participantId: 2, itemIndex: 0, weightType: "equal", weightValue: 10000 },
    ]);
  });

  it("falls back to equal when a quantity line has no units entered", () => {
    const shares = buildItemShares([
      { participantIds: [1, 2], quantity: 4, participantQuantities: {} },
    ]);
    expect(shares.map((s) => s.weightType)).toEqual(["equal", "equal"]);
    expect(shares.every((s) => s.quantity === undefined)).toBe(true);
  });

  it("emits nothing for an unassigned line and indexes the rest", () => {
    const shares = buildItemShares([
      { participantIds: [], quantity: 0, participantQuantities: {} },
      { participantIds: [3], quantity: 0, participantQuantities: {} },
    ]);
    expect(shares).toEqual([
      { participantId: 3, itemIndex: 1, weightType: "equal", weightValue: 10000 },
    ]);
  });

  it("splits three single units of $10.00 as 334/333/333 cents", () => {
    const shares = buildItemShares([
      { participantIds: [1, 2, 3], quantity: 3, participantQuantities: { 1: 1, 2: 1, 3: 1 } },
    ]);
    expect(shares.map((s) => s.weightValue)).toEqual([3333, 3333, 3333]);
    const { consumedCents } = computeConsumption(
      [
        { id: 1, name: "Alice" },
        { id: 2, name: "Bob" },
        { id: 3, name: "Carol" },
      ],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 1000,
          splitMode: "itemized",
          lineItems: [{ id: 10, name: "Pie", amountCents: 1000, participantIds: [1, 2, 3] }],
          shares: shares.map((s) => ({ ...s, lineItemId: 10 })),
        },
      ],
    );
    expect([1, 2, 3].map((id) => consumedCents.get(id))).toEqual([334, 333, 333]);
  });

  it("assigns a line to a group as one equal group share, with no units", () => {
    expect(
      buildItemShares([
        { participantIds: [], groupIds: [7], quantity: 3, participantQuantities: { 1: 3 } },
      ]),
    ).toEqual([{ groupId: 7, itemIndex: 0, weightType: "equal", weightValue: 10000 }]);
  });

  it("splits a group line by the group's live members, counting an overlapping pick once", () => {
    const shares = buildItemShares([
      { participantIds: [3], groupIds: [7], quantity: 0, participantQuantities: {} },
    ]);
    expect(shares).toEqual([
      { participantId: 3, itemIndex: 0, weightType: "equal", weightValue: 10000 },
      { groupId: 7, itemIndex: 0, weightType: "equal", weightValue: 10000 },
    ]);
    const members = (groupId: number) => (groupId === 7 ? [1, 2, 3] : []);
    // The spare cent goes by tab order, so picking Carol first doesn't cost her.
    const { consumedCents } = computeConsumption(
      [
        { id: 1, name: "Alice" },
        { id: 2, name: "Bob" },
        { id: 3, name: "Carol" },
      ],
      [
        {
          payerId: 1,
          taxCents: 0,
          tipCents: 0,
          totalCents: 1000,
          splitMode: "itemized",
          lineItems: [{ id: 10, name: "Pie", amountCents: 1000, participantIds: [] }],
          shares: shares.map((s) => ({ ...s, lineItemId: 10 })),
        },
      ],
      members,
    );
    expect([1, 2, 3].map((id) => consumedCents.get(id))).toEqual([334, 333, 333]);
  });

  it("emits nothing for a line with neither people nor groups", () => {
    expect(
      buildItemShares([
        { participantIds: [], groupIds: [], quantity: 0, participantQuantities: {} },
      ]),
    ).toEqual([]);
  });
});
