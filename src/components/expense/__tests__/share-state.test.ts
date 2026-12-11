import { describe, expect, it } from "vitest";
import { groupSplitShares, sharesForSelection } from "../share-state";

describe("sharesForSelection", () => {
  const ana = { participantId: 1, weightType: "amount" as const, weightValue: 333 };

  it("keeps existing weights and gives newcomers an equal share, in selection order", () => {
    expect(sharesForSelection([ana], [2, 1])).toEqual([
      { participantId: 2, weightType: "equal", weightValue: 10000 },
      ana,
    ]);
  });

  it("drops people who are no longer selected", () => {
    expect(sharesForSelection([ana], [])).toEqual([]);
  });
});

describe("groupSplitShares", () => {
  it("lists groups, then only the people picked outside them", () => {
    expect(groupSplitShares([7], [1, 2], new Set([2, 3]))).toEqual([
      { groupId: 7, lineItemId: null, weightType: "equal", weightValue: 10000 },
      { participantId: 1, lineItemId: null, weightType: "equal", weightValue: 10000 },
    ]);
  });
});
