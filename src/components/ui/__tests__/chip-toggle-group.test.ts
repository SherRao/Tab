import { describe, expect, it } from "vitest";
import type { ReactElement } from "react";
import { ChipToggleGroup } from "../chip-toggle-group";

const participants = [
  { id: 1, name: "Ana" },
  { id: 2, name: "Ben" },
  { id: 3, name: "Cy" },
];

/** The group has no hooks, so it can be called directly and its handlers invoked. */
function clickSelectAll(selectedIds: number[], lockedIds: number[] = []) {
  const toggled: number[] = [];
  const tree = ChipToggleGroup({
    participants,
    selectedIds,
    lockedIds,
    showSelectAll: true,
    onToggle: (id) => toggled.push(id),
  });
  const [selectAll] = (tree.props as { children: [ReactElement<{ onClick: () => void }>] })
    .children;
  selectAll.props.onClick();
  return toggled;
}

describe("ChipToggleGroup select-all", () => {
  it("selects only the people not yet selected", () => {
    expect(clickSelectAll([2])).toEqual([1, 3]);
  });

  it("clears everyone when all are selected", () => {
    expect(clickSelectAll([1, 2, 3])).toEqual([1, 2, 3]);
  });

  it("never toggles a locked id, whether selecting or clearing", () => {
    expect(clickSelectAll([], [1])).toEqual([2, 3]);
    expect(clickSelectAll([1, 2, 3], [1])).toEqual([2, 3]);
  });
});
