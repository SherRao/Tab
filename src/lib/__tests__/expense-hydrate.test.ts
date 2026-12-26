import { describe, expect, it } from "vitest";
import { hydrateReceiptSplits, hydrateSplit } from "../expense-hydrate";
import { readReceipt, type EditorItem } from "../receipt-payload";
import { splitRows, togglePerson, type SplitRow } from "../split-value";

const PEOPLE = [1, 2, 3];
const CONTEXT = { peopleIds: PEOPLE, currency: "CAD" };

const stored = (rows: SplitRow[], lineItemId: number | null = null) =>
  rows.map((r) => ({
    participantId: r.participantId ?? null,
    groupId: r.groupId ?? null,
    lineItemId,
    weightType: r.weightType,
    weightValue: r.weightValue,
    quantity: r.quantity ?? null,
  }));
const row = (
  participantId: number,
  weightType: SplitRow["weightType"] = "equal",
  weightValue = 10000,
  quantity?: number,
): SplitRow => ({
  participantId,
  weightType,
  weightValue,
  ...(quantity != null && { quantity }),
});

const KINDS: [string, SplitRow[], object, number?][] = [
  ["everyone", PEOPLE.map((id) => row(id)), { who: "everyone" }],
  ["everyone, with an old weight", PEOPLE.map((id) => row(id, "equal", 1)), { who: "everyone" }],
  ["some people", [row(2)], { who: "chosen", participantIds: [2], kind: "equal" }],
  [
    "a group and a person",
    [{ groupId: 7, weightType: "equal", weightValue: 10000 }, row(1)],
    { who: "chosen", groupIds: [7], participantIds: [1] },
  ],
  [
    "percents, without units",
    [row(1, "percent", 7000), row(2, "percent", 3000)],
    { kind: "percent", values: { 1: "70", 2: "30" } },
  ],
  [
    "a fixed amount and the rest",
    [row(1, "amount", 1000), row(2), row(3)],
    { kind: "amount", values: { 1: "10.00", 2: "", 3: "" } },
  ],
  [
    "units",
    [row(1, "percent", 6667, 2), row(2, "percent", 3333, 1)],
    { kind: "units", values: { 1: "2", 2: "1" } },
    3,
  ],
  ["units on a quantity of 1", [row(1, "percent", 10000, 1)], { kind: "units" }, 1],
  [
    "units not all assigned",
    [row(1, "percent", 3333, 1), row(2, "percent", 3333, 1), row(3, "percent", 0, 0)],
    { kind: "units", values: { 1: "1", 2: "1", 3: "0" } },
    3,
  ],
];

describe("hydrateSplit", () => {
  it.each(KINDS)("reads %s and saves it back unchanged", (_name, rows, expected) => {
    const split = hydrateSplit(stored(rows), CONTEXT);
    expect(split).toMatchObject(expected);
    expect(splitRows(split, () => [2, 3], CONTEXT)).toEqual(rows);
  });

  it.each(KINDS.filter(([name]) => !name.includes("old weight")))(
    "rebuilds the same rows for %s from what the editor shows",
    (_name, rows, _expected, quantity) => {
      const { stored: _, ...shown } = hydrateSplit(stored(rows), CONTEXT);
      expect(splitRows(shown, () => [2, 3], { ...CONTEXT, quantity })).toEqual(rows);
    },
  );

  it("keeps a line nobody was assigned to that way until it is changed", () => {
    const split = hydrateSplit([], CONTEXT);
    expect(split.who).toBe("everyone");
    expect(splitRows(split, () => [], CONTEXT)).toEqual([]);
    expect(splitRows(togglePerson(split, 2, PEOPLE), () => [], CONTEXT)).toEqual([row(2)]);
  });

  it("lists names instead of Everyone after someone joins, and doesn't add them", () => {
    const rows = PEOPLE.map((id) => row(id));
    const joined = { ...CONTEXT, peopleIds: [...PEOPLE, 4] };
    const split = hydrateSplit(stored(rows), joined);
    expect(split).toMatchObject({ who: "chosen", participantIds: PEOPLE });
    expect(splitRows(split, () => [], joined)).toEqual(rows);
  });

  it("keeps fixed amounts and percents saved together, which the picker can't build", () => {
    const rows = [row(1, "amount", 1000), row(2, "percent", 6000), row(3, "percent", 4000)];
    const split = hydrateSplit(stored(rows), CONTEXT);
    expect(split).toMatchObject({ who: "mixed", participantIds: PEOPLE });
    expect(splitRows(split, () => [], CONTEXT)).toEqual(rows);
  });
});

describe("hydrateReceiptSplits", () => {
  const receipt = (
    splitMode: "itemized" | "even",
    shares: ReturnType<typeof stored>,
    lineIds = [40, 41],
  ) =>
    ({
      expense: { splitMode },
      items: lineIds.map((id) => ({ item: { id } })),
      shares,
    }) as unknown as Parameters<typeof hydrateReceiptSplits>[0];

  it("opens a leftover without rows as In proportion, and saves it with none", () => {
    const { overall, lines } = hydrateReceiptSplits(
      receipt("itemized", stored([row(1)], 40)),
      CONTEXT,
    );
    expect(overall.who).toBe("proportional");
    expect(splitRows(overall, () => [], CONTEXT)).toEqual([]);
    expect(lines[0]).toMatchObject({ who: "chosen", participantIds: [1] });
    expect(lines[1]).toMatchObject({ who: "everyone", stored: [] });
  });

  it("reads a whole split saved with nobody selected as everyone", () => {
    expect(hydrateReceiptSplits(receipt("even", []), CONTEXT).overall.who).toBe("everyone");
  });

  it("saves an untouched receipt's rows as they were, leftover included at zero", () => {
    const shares = [...stored([row(1), row(2)]), ...stored([row(3)], 40)];
    const { overall, lines } = hydrateReceiptSplits(receipt("itemized", shares), CONTEXT);
    const items: EditorItem[] = lines.map((split, id) => ({
      id,
      name: "Dish",
      amount: "5.00",
      quantity: "",
      split,
    }));
    const { payload, overallCents, problems } = readReceipt(
      { items, tax: "0.00", tip: "0.00", enteredTotal: "10.00", overall, listed: false },
      { ...CONTEXT, membersOf: () => [] },
    );
    expect(overallCents).toBe(0);
    expect(problems).toEqual([]);
    expect(payload).toMatchObject({ splitMode: "itemized", leftover: "shares" });
    expect(payload.shares).toEqual([row(1), row(2), { ...row(3), itemIndex: 0 }]);
  });
});
