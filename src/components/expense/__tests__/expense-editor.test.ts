import { describe, expect, it, vi } from "vitest";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ExpenseEditor from "../expense-editor";
import type { EditorItem } from "@/lib/receipt-payload";
import {
  EVERYONE,
  PROPORTIONAL,
  setKind,
  setShareValue,
  toggleGroup,
  togglePerson,
  type SplitValue,
} from "@/lib/split-value";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/lib/actions", () => ({}));

const IDS = [1, 2, 3];
const people = ["Ana", "Ben", "Cy"].map((name, i) => ({
  id: IDS[i],
  name,
  color: i * 4,
  avatar: { kind: "initial" as const, letter: name[0] },
}));

type Initial = ComponentProps<typeof ExpenseEditor>["initial"];

let nextId = 1;
const item = (amount: string, extra: Partial<EditorItem> = {}): EditorItem => ({
  id: nextId++,
  name: "Dish",
  amount,
  quantity: "",
  split: EVERYONE,
  ...extra,
});

function render(
  initial: Partial<Initial>,
  props: Partial<ComponentProps<typeof ExpenseEditor>> = {},
) {
  return renderToStaticMarkup(
    createElement(ExpenseEditor, {
      token: "t",
      people,
      currency: "CAD",
      tabExpenses: [],
      initial: {
        description: "",
        payerId: 1,
        items: [],
        tax: "",
        tip: "",
        total: "",
        overall: EVERYONE,
        ...initial,
      },
      ...props,
    }),
  ).replaceAll("&#x27;", "'");
}

/** Each person's amount in the share summary. */
const shares = (html: string) =>
  [...html.slice(html.indexOf("<aside")).matchAll(/<li.*?<\/li>/g)].map(
    ([li]) => />([^<>]*)<\/span><\/li>/.exec(li)![1],
  );
const saveBlocked = /<button type="button" disabled="" class="btn-ink/;

describe("a receipt with only a total", () => {
  it("starts split between everyone, with no question, items, tax, or tip", () => {
    const html = render({ total: "10.00" });
    expect(html).toContain(">Everyone<");
    expect(html).toContain("+ Add items");
    for (const gone of ["How should this be split", "By items", "As a total", ">Tax<", ">Tip<"]) {
      expect(html).not.toContain(gone);
    }
    expect(shares(html)).toEqual(["CA$3.34", "CA$3.33", "CA$3.33"]);
  });

  it("offers tax and tip when the receipt already has one", () => {
    expect(render({ total: "10.00", tip: "1.00" })).toContain(">Tip<");
    expect(render({ total: "10.00", tax: "0.00", tip: "0.00" })).not.toContain(">Tip<");
  });
});

describe("a receipt with items", () => {
  it("collapses each line to its name, amount, quantity, and people", () => {
    const html = render({
      items: [
        item("9.00", { name: "Beers", quantity: "3", split: togglePerson(EVERYONE, 2, IDS) }),
        item("4.00"),
      ],
    });
    expect(html).toMatch(/Beers<\/span><span[^>]*>×3</);
    expect(html).toMatch(/<span class="inline-block[^>]*style="[^"]*">Ben</);
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(html).not.toContain('aria-label="Item name"');
    expect(html).toContain("Tap to claim");
  });

  it("shows a leftover as Everything else, and nothing when the lines cover the total", () => {
    const html = render({ items: [item("4.00")], tax: "1", total: "10.00" });
    expect(html).toMatch(/Everything else<.*?CA\$5\.00</);
    expect(render({ items: [item("4.00")], total: "4.00" })).not.toContain("Everything else");
    const old = render({ items: [item("4.00")], total: "10.00", overall: PROPORTIONAL });
    expect(old).toMatch(/Everything else<.*?>In proportion</);
  });

  it("calls lines above the total a discount, and still saves", () => {
    const html = render({
      items: [
        item("60", { split: togglePerson(EVERYONE, 1, IDS) }),
        item("30", { split: togglePerson(EVERYONE, 2, IDS) }),
      ],
      total: "81.00",
    });
    expect(html).toContain("Items, tax, and tip come to CA$9.00 more than the total.");
    expect(html).not.toContain("Everything else");
    expect(html).not.toMatch(saveBlocked);
    expect(shares(html)).toEqual(["CA$54.00", "CA$27.00", "CA$0.00"]);
  });

  it("marks a line without an amount, and only that one", () => {
    const badge = "Needs an amount to count.";
    expect(render({ items: [item("")] })).toContain(badge);
    expect(render({ items: [item("0")] })).toContain(badge);
    expect(render({ items: [item("4")] })).not.toContain(badge);
  });

  it("drops the leftover and the shares while an amount is unreadable", () => {
    for (const bad of [
      { items: [item("5"), item("12,50")] },
      { items: [item("5")], tax: "abc" },
      { items: [item("5")], tip: "1O" },
    ]) {
      const html = render({ ...bad, total: "20" });
      expect(html).not.toContain("Everything else");
      expect(shares(html)).toEqual(["–", "–", "–"]);
      expect(html).toMatch(saveBlocked);
    }
  });

  it("uses whole units for a currency without decimals", () => {
    const html = render({ items: [item("333")], tax: "1", total: "335" }, { currency: "JPY" });
    expect(html).toMatch(/Everything else<.*?¥1</);
  });
});

describe("total field", () => {
  const totalField = (html: string) =>
    />Total<\/label>.*?<input [^>]*value="([^"]*)"/.exec(html)?.[1];

  it("fills an empty total with the lines, tax, and tip", () => {
    const html = render({ items: [item("10.10"), item("0.20")], tax: "1.05", tip: "2" });
    expect(totalField(html)).toBe("13.35");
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

describe("custom shares", () => {
  const fixed = (...values: string[]) =>
    values.reduce<SplitValue>(
      (split, value, i) => setShareValue(split, i + 1, value),
      setKind(EVERYONE, "amount", IDS),
    );

  it("block Save when fixed amounts leave a remainder nobody takes", () => {
    const html = render({ total: "10.00", overall: fixed("3.33", "3.33", "3.33") });
    expect(html).toContain("Fixed amounts add up to CA$9.99, CA$0.01 short of CA$10.00.");
    expect(html).toMatch(saveBlocked);
  });

  it("aren't compared with an unreadable total", () => {
    const html = render({ total: "12,50", overall: fixed("3.33", "3.33", "3.33") });
    expect(html).not.toContain("Fixed amounts add up to");
    expect(html).toContain("Enter a valid total.");
  });

  it("read as names and custom, never as Everyone", () => {
    const html = render({ total: "10.00", overall: fixed("4") });
    expect(html).toMatch(/>Ana<.*>Ben<.*>Cy<.*>custom</);
    expect(html).not.toContain(">Everyone<");
    expect(shares(html)).toEqual(["CA$4.00", "CA$3.00", "CA$3.00"]);
  });

  it("count each person once across groups and individual picks", () => {
    const overall = toggleGroup(togglePerson(EVERYONE, 2, IDS), 7, IDS);
    const groups = [{ id: 7, name: "Car", memberIds: [2, 3] }];
    expect(shares(render({ total: "10.00", overall }, { groups }))).toEqual([
      "CA$0.00",
      "CA$5.00",
      "CA$5.00",
    ]);
  });
});

describe("a whole split that lists items", () => {
  const html = render({ total: "10.00", items: [item("4.00", { name: "Tacos" })], listed: true });

  it("shows them as not used, with a way to split by item", () => {
    expect(html).toContain("Tacos");
    expect(html).toContain("This item doesn't affect who pays.");
    expect(html).toContain("Split by item");
    expect(shares(html)).toEqual(["CA$3.34", "CA$3.33", "CA$3.33"]);
  });

  it("doesn't let them be edited or added to", () => {
    expect(html).not.toContain("+ Add");
    expect(html).not.toContain("Tap to claim");
    expect(html).not.toContain("Everything else");
  });
});
