import { describe, expect, it, vi } from "vitest";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ExpenseEditor from "../expense-editor";
import type { EditorItem } from "../line-item-row";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/lib/actions", () => ({}));

const participants = [
  { id: 1, name: "Ana" },
  { id: 2, name: "Ben" },
  { id: 3, name: "Cy" },
];

type Initial = NonNullable<ComponentProps<typeof ExpenseEditor>["initial"]>;

function item(amount: string, extra: Partial<EditorItem> = {}): EditorItem {
  return {
    name: "Dish",
    amount,
    participantIds: [],
    groupIds: [],
    quantity: "",
    participantQuantities: {},
    ...extra,
  };
}

function render(
  initial: Partial<Initial>,
  props: Partial<ComponentProps<typeof ExpenseEditor>> = {},
) {
  return renderToStaticMarkup(
    createElement(ExpenseEditor, {
      token: "t",
      participants,
      currency: "CAD",
      initial: {
        description: "",
        payerId: 1,
        items: [],
        tax: "",
        tip: "",
        total: "",
        splitMode: "itemized",
        selectedParticipantIds: [1, 2, 3],
        ...initial,
      },
      ...props,
    }),
  ).replaceAll("&#x27;", "'");
}

describe("itemized summary", () => {
  it("sums lines to the cent and reports the discrepancy", () => {
    const html = render({
      items: [item("3.333"), item("3.34"), item("3.33", { participantIds: [1] }), item("")],
      tax: "0.01",
      tip: "0.02",
      total: "10.00",
    });
    expect(html).toContain("Items so far: CA$10.00");
    expect(html).toContain(
      "Items (10.00) + tax + tip = 10.03, but the total you entered is 10.00 (-0.03).",
    );
    expect(html).toContain("2 line items have no assignees");
  });

  it("drops the mismatch warning while an amount is unreadable", () => {
    for (const bad of [
      { items: [item("5"), item("12,50")] },
      { items: [item("5")], tax: "abc" },
      { items: [item("5")], tip: "1O" },
    ]) {
      const html = render({ ...bad, total: "20" });
      expect(html).toContain("Items so far: CA$5.00");
      expect(html).not.toContain("You can still save");
    }
  });

  it("uses whole units for a currency without decimals", () => {
    const html = render({ items: [item("333")], tax: "1", total: "335" }, { currency: "JPY" });
    expect(html).toContain("Items (333) + tax + tip = 334, but the total you entered is 335 (+1).");
  });
});

describe("total field", () => {
  const totalField = (html: string) =>
    />Total<\/label>.*?<input [^>]*value="([^"]*)"/.exec(html)?.[1];

  it("fills an empty total with the lines, tax, and tip", () => {
    const html = render({ items: [item("10.10"), item("0.20")], tax: "1.05", tip: "2" });
    expect(totalField(html)).toBe("13.35");
    expect(html).not.toContain("You can still save");
  });

  it("fills whole units on a currency without decimals", () => {
    const html = render({ items: [item("1,250")], tax: "125" }, { currency: "JPY" });
    expect(totalField(html)).toBe("1375");
  });

  it("leaves a total that already has a value", () => {
    expect(totalField(render({ items: [item("5")], total: "20" }))).toBe("20");
  });

  it("counts tax and tip before any line has an amount", () => {
    expect(totalField(render({ items: [item("")], tax: "1", tip: "2" }))).toBe("3.00");
  });

  it("stays empty when there is nothing to add up", () => {
    expect(totalField(render({ items: [item("")] }))).toBe("");
  });

  it("stays empty while tax or tip is unreadable", () => {
    expect(totalField(render({ items: [item("5")], tax: "abc" }))).toBe("");
  });
});

describe("as-a-total split", () => {
  const even = { splitMode: "even" as const, total: "10.00" };
  const amount = (participantId: number) => ({
    participantId,
    weightType: "amount" as const,
    weightValue: 333,
  });

  it("blocks Save when fixed shares leave a remainder", () => {
    const html = render({ ...even, shares: [amount(1), amount(2), amount(3)] });
    expect(html).toContain("Fixed shares add up to CA$9.99, CA$0.01 short of the CA$10.00 total.");
    expect(html).toMatch(/<button type="button" disabled="" class="btn-ink/);
  });

  it("leaves an unreadable total to the save error instead of comparing shares to 0", () => {
    const html = render({ ...even, total: "12,50", shares: [amount(1)] });
    expect(html).not.toContain("Fixed shares add up to");
    expect(html).not.toMatch(/<button type="button" disabled="" class="btn-ink/);
  });

  it("defaults everyone selected to an equal share", () => {
    const html = render({ ...even, selectedParticipantIds: [1, 3] });
    expect(html.match(/>Equal<\/span><button/g)).toHaveLength(2);
  });

  it("counts each person once across groups and individual picks", () => {
    const html = render(
      { ...even, selectedParticipantIds: [1, 2], selectedGroupIds: [7] },
      { groups: [{ id: 7, name: "Car", memberIds: [2, 3] }] },
    );
    expect(html).toContain("Splitting equally between 3 people.");
  });
});

describe("per-unit lines", () => {
  const line = (participantQuantities: Record<number, number>) =>
    render({
      items: [item("9.00", { participantIds: [1, 2], quantity: "3", participantQuantities })],
    });

  it("shows how many units are assigned until they match", () => {
    expect(line({ 1: 1, 2: 1 })).toContain("2 of 3 assigned");
    expect(line({ 1: 2, 2: 1 })).not.toContain("3 of 3 assigned");
  });
});
