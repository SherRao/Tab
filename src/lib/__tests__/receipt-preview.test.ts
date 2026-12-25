import { describe, expect, it } from "vitest";
import { computeConsumption, type LedgerExpense } from "../ledger";
import { readReceipt, type EditorItem, type ReceiptForm } from "../receipt-payload";
import { previewReceipt } from "../receipt-preview";
import {
  EVERYONE,
  PROPORTIONAL,
  setKind,
  setShareValue,
  togglePerson,
  type SplitValue,
} from "../split-value";

const people = ["Nausher", "Sam", "Priya", "Jo"].map((name, i) => ({ id: i + 1, name }));
const peopleIds = people.map((p) => p.id);
const membersOf = () => [];
const context = { peopleIds, membersOf, currency: "CAD" };

const only = (...ids: number[]) =>
  ids.reduce<SplitValue>((split, id) => togglePerson(split, id, peopleIds), EVERYONE);
const item = (amount: string, split = EVERYONE, extra: Partial<EditorItem> = {}): EditorItem => ({
  id: 1,
  name: "Dish",
  amount,
  quantity: "",
  split,
  ...extra,
});
const form = (patch: Partial<ReceiptForm>): ReceiptForm => ({
  items: [],
  tax: "",
  tip: "",
  enteredTotal: null,
  overall: EVERYONE,
  listed: false,
  ...patch,
});
const read = (patch: Partial<ReceiptForm>) => readReceipt(form(patch), context);

/** Seven cents between four people leaves carries behind, so a later receipt's spare cents move. */
const others: LedgerExpense[] = [3, 5, 9].map((id) => ({
  id,
  payerId: 1,
  taxCents: 0,
  tipCents: 0,
  totalCents: 1007,
  splitMode: "even",
  lineItems: [],
  shares: [1, 2, 3].map((participantId) => ({
    participantId,
    weightType: "equal",
    weightValue: 10000,
  })),
}));

const wine = {
  enteredTotal: "120.01",
  items: [item("40", only(1, 2)), item("22", only(3))],
  tax: "1.03",
};

/** What the tab charges once the payload is stored with real ids. */
function saved(patch: Partial<ReceiptForm>, id: number, tab: LedgerExpense[]) {
  const { payload } = read(patch);
  const stored: LedgerExpense = {
    id,
    payerId: 2,
    taxCents: payload.taxCents,
    tipCents: payload.tipCents,
    totalCents: payload.totalCents,
    splitMode: payload.splitMode,
    lineItems: payload.items.map((line, i) => ({ id: 70 + i, participantIds: [], ...line })),
    shares: payload.shares.map(({ itemIndex, ...share }) => ({
      ...share,
      lineItemId: itemIndex == null ? null : 70 + itemIndex,
    })),
  };
  const all = [...tab.filter((e) => e.id !== id), stored];
  return computeConsumption(people, all).splits.at(-1)!.consumedCents;
}

describe("previewReceipt", () => {
  it.each([
    ["with a leftover for everyone", wine],
    ["with a leftover in proportion", { ...wine, overall: PROPORTIONAL }],
    ["split as a whole", { enteredTotal: "10.00", overall: only(1, 2, 3) }],
  ])("matches what saving charges, %s", (_name, patch) => {
    const fresh = previewReceipt(read(patch), { people, expenses: others, membersOf })!;
    expect(fresh.consumedCents).toEqual(saved(patch, 10, others));
    // Editing the middle receipt keeps its place, so the carries before it are the same.
    const edit = previewReceipt(read(patch), {
      expenseId: 5,
      people,
      expenses: others,
      membersOf,
    })!;
    expect(edit.consumedCents).toEqual(saved(patch, 5, others));
  });

  it("follows the tab's spare cents: a new receipt evens out what earlier ones left", () => {
    const patch = { enteredTotal: "10.00", overall: only(1, 2, 3) };
    const alone = previewReceipt(read(patch), { people, expenses: [], membersOf })!;
    expect([...alone.consumedCents.values()]).toEqual([334, 333, 333]);
    const later = previewReceipt(read(patch), {
      people,
      expenses: [{ ...others[0], totalCents: 1000 }],
      membersOf,
    })!;
    expect([...later.consumedCents.values()]).toEqual([333, 334, 333]);
  });

  it("splits each line and the leftover to the cent", () => {
    const patch = { ...wine, enteredTotal: "120", tax: "" };
    const split = previewReceipt(read(patch), { people, expenses: [], membersOf })!;
    expect([...split.consumedCents.values()]).toEqual([3450, 3450, 3650, 1450]);
    expect([...split.everythingElseShareCents.values()]).toEqual([1450, 1450, 1450, 1450]);
  });

  it("is null while an amount or a share can't be read", () => {
    const options = { people, expenses: [], membersOf };
    expect(previewReceipt(read({ items: [item("12,50")] }), options)).toBeNull();
    const bad = setShareValue(setKind(EVERYONE, "percent", peopleIds), 1, "x");
    expect(previewReceipt(read({ enteredTotal: "10", overall: bad }), options)).toBeNull();
  });
});

describe("readReceipt", () => {
  it("drops blank lines, and saves a receipt with only those as a whole split", () => {
    const blank = item("", EVERYONE, { name: " " });
    const half = read({ enteredTotal: "10", items: [blank, item("4")] });
    expect(half.payload.items).toHaveLength(1);
    expect(half.lineIndexes).toEqual([1]);
    expect(half.payload.shares.filter((s) => s.itemIndex === 0)).toHaveLength(4);
    const none = read({ enteredTotal: "10", items: [blank], overall: PROPORTIONAL });
    expect(none.payload).toMatchObject({ splitMode: "even", items: [], leftover: undefined });
    expect(none.payload.shares).toHaveLength(4);
    expect(none.overallCents).toBe(1000);
  });

  it("keeps the leftover's split while there is none to divide", () => {
    const { payload, problems } = read({ items: [item("9")], overall: only(1) });
    expect(payload).toMatchObject({ totalCents: 900, leftover: "shares" });
    expect(payload.shares).toContainEqual({
      participantId: 1,
      weightType: "equal",
      weightValue: 10000,
    });
    expect(problems).toEqual([]);
  });

  it("says when the leftover's fixed amounts no longer fit", () => {
    const sixty = setShareValue(setKind(EVERYONE, "amount", peopleIds), 1, "60");
    expect(read({ enteredTotal: "100", overall: sixty }).problems).toEqual([]);
    expect(read({ enteredTotal: "100", overall: sixty, items: [item("50")] }).problems).toEqual([
      {
        kind: "shares",
        scope: "overall",
        problem: { kind: "amount_over", sumCents: 6000, totalCents: 5000 },
      },
    ]);
  });

  it("lets a line's units go unassigned, but not over its quantity", () => {
    const units = (...typed: string[]) =>
      typed.reduce<SplitValue>(
        (split, value, i) => setShareValue(split, i + 1, value),
        setKind(only(1, 2), "units", peopleIds),
      );
    const line = (split: SplitValue) => read({ items: [item("9", split, { quantity: "3" })] });
    expect(line(units("1", "1")).problems).toEqual([]);
    expect(line(units("4")).problems).toEqual([{ kind: "units_over", scope: 0 }]);
  });

  it("keeps the rows of items a whole split only lists", () => {
    const row = { participantId: 2, weightType: "equal", weightValue: 1 } as const;
    const { payload } = read({
      enteredTotal: "10",
      items: [item("4", { ...only(2), stored: [row] })],
      listed: true,
    });
    expect(payload).toMatchObject({ splitMode: "even", items: [{ amountCents: 400 }] });
    expect(payload.shares).toHaveLength(5);
    expect(payload.shares.at(-1)).toEqual({ ...row, itemIndex: 0 });
  });
});
