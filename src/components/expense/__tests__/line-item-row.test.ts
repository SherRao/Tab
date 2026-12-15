import { describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { LineItemRow, type EditorItem } from "../line-item-row";

type InputProps = {
  type?: string;
  onChange: (e: { target: { value: string } }) => void;
  children?: ReactNode;
};

function numberInputs(node: ReactNode): InputProps[] {
  if (Array.isArray(node)) return node.flatMap(numberInputs);
  if (!isValidElement<InputProps>(node)) return [];
  if (node.type === "input" && node.props.type === "number") return [node.props];
  return numberInputs(node.props.children);
}

/** The line quantity input, then one unit input per assignee. */
function setup() {
  const onPatch = vi.fn<(patch: Partial<EditorItem>) => void>();
  const row = LineItemRow({
    item: {
      name: "Beers",
      amount: "9.00",
      participantIds: [1, 2],
      groupIds: [],
      quantity: "2",
      participantQuantities: {},
    },
    participants: [
      { id: 1, name: "Ana" },
      { id: 2, name: "Ben" },
    ],
    groups: [],
    onPatch,
    onToggleAssignee: () => {},
    onToggleGroup: () => {},
    onAssignAll: () => {},
    onRemove: () => {},
    removable: false,
    currency: "CAD",
  });
  const [quantity, units] = numberInputs(row);
  const type = (input: InputProps, value: string) => input.onChange({ target: { value } });
  return { onPatch, quantity, units, type };
}

describe("LineItemRow quantity inputs", () => {
  it("takes only whole, non-negative line quantities", () => {
    const { onPatch, quantity, type } = setup();
    for (const value of ["-1", "1.5", "1e3"]) type(quantity, value);
    expect(onPatch).not.toHaveBeenCalled();
    for (const value of ["3", ""]) type(quantity, value);
    expect(onPatch.mock.calls).toEqual([[{ quantity: "3" }], [{ quantity: "" }]]);
  });

  it("keeps a person's units between zero and the line quantity", () => {
    const { onPatch, units, type } = setup();
    for (const value of ["-1", "1", "5"]) type(units, value);
    expect(onPatch.mock.calls.map(([patch]) => patch.participantQuantities?.[1])).toEqual([
      0, 1, 2,
    ]);
  });
});
