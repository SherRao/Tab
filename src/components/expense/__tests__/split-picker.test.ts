import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SplitPicker } from "../split-picker";
import { EVERYONE, setKind, setShareValue, toggleGroup, type SplitValue } from "@/lib/split-value";

const IDS = [1, 2, 3];
const people = ["Ana", "Ben", "Cy"].map((name, i) => ({
  id: IDS[i],
  name,
  color: i,
  avatar: { kind: "initial" as const, letter: name[0] },
}));

const render = (
  split: SplitValue,
  {
    quantity = 0,
    allowProportional = false,
  }: { quantity?: number; allowProportional?: boolean } = {},
) =>
  renderToStaticMarkup(
    createElement(SplitPicker, {
      split,
      onChange: () => {},
      people,
      groups: [{ id: 7, name: "Car", memberIds: [2, 3] }],
      currency: "CAD",
      quantity,
      allowProportional,
      sharesCents: new Map([[1, 250]]),
      issue: null,
      onEditGroup: () => {},
      onNewGroup: () => {},
    }),
  ).replaceAll("&#x27;", "'");

describe("SplitPicker", () => {
  it("offers units only on a line with a quantity above 1 or units already set", () => {
    expect(render(EVERYONE)).not.toContain(">Units<");
    expect(render(EVERYONE, { quantity: 1 })).not.toContain(">Units<");
    expect(render(EVERYONE, { quantity: 2 })).toContain(">Units<");
    expect(render(setKind(EVERYONE, "units", IDS), { quantity: 1 })).toContain(">Units<");
  });

  it("offers In proportion only for a leftover", () => {
    expect(render(EVERYONE)).not.toContain("In proportion");
    expect(render(EVERYONE, { allowProportional: true })).toContain("In proportion");
  });

  it("says how many units are assigned", () => {
    let split = setKind(EVERYONE, "units", IDS);
    split = setShareValue(setShareValue(split, 1, "1"), 2, "1");
    expect(render(split, { quantity: 3 })).toContain("2 of 3 assigned");
  });

  it("gives each person a labelled field and shows the cents they bear", () => {
    const html = render(setShareValue(setKind(EVERYONE, "percent", IDS), 1, "33.33"));
    expect(html).toMatch(/aria-label="Ana's share"[^>]*value="33\.33"/);
    expect(html).toContain("CA$2.50");
  });

  it("replaces custom shares with a note while a group is chosen, and says why its members can't be tapped", () => {
    const html = render(toggleGroup(setKind(EVERYONE, "percent", IDS), 7, IDS));
    expect(html).toContain("Splitting equally between 3 people. Groups always split evenly.");
    expect(html).not.toContain("'s share");
    expect(html).toMatch(/aria-disabled="true" aria-pressed="true"[^>]*>✓ Ben</);
  });
});
