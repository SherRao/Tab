import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import type { ExpensePayload } from "@/lib/actions";
import { hydrateReceiptSplits } from "@/lib/expense-hydrate";
import { toFixedMoney } from "@/lib/format";
import { computeConsumption } from "@/lib/ledger";
import { toLedgerExpenses } from "@/lib/ledger-input";
import type { ExpenseWithItems } from "@/lib/queries";
import { readReceipt, type ReceiptForm } from "@/lib/receipt-payload";
import { previewReceipt } from "@/lib/receipt-preview";
import { EVERYONE, setKind, setShareValue, togglePerson } from "@/lib/split-value";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const owner = { email: "leftover-owner@test.dev", username: "leftoverowner", displayName: "Owner" };
let ownerId = 0;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({ id: ownerId, ...owner });
  return { ...actual, requireSession: async () => user(), getSessionUser: async () => user() };
});

let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");

beforeAll(async () => {
  if (!hasDb) return;
  const dbModule = await import("@/db");
  await dbModule.runMigrations();
  const schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const [user] = await dbModule.db.insert(schema.users).values(owner).returning();
  ownerId = user.id;
});

async function setup(name: string, ...names: string[]) {
  const { event, participants } = await queries.createEventRecord(name, names, ownerId);
  const people = participants.map((p) => ({ id: p.id, name: p.name }));
  const context = { peopleIds: people.map((p) => p.id), membersOf: () => [], currency: "CAD" };
  const charged = async () => {
    const rows = await queries.getExpenses(event.id);
    const { splits } = computeConsumption(people, toLedgerExpenses(rows));
    return splits.map(({ consumedCents }) => people.map((p) => consumedCents.get(p.id) ?? 0));
  };
  /** The form the edit page opens for a stored receipt. */
  const reopen = (row: ExpenseWithItems): ReceiptForm => {
    const splits = hydrateReceiptSplits(row, context);
    return {
      items: row.items.map(({ item }, i) => ({
        id: item.id,
        name: item.name,
        amount: toFixedMoney(item.amountCents, "CAD"),
        quantity: item.quantity > 0 ? String(item.quantity) : "",
        split: splits.lines[i],
      })),
      tax: toFixedMoney(row.expense.taxCents, "CAD"),
      tip: toFixedMoney(row.expense.tipCents, "CAD"),
      enteredTotal: toFixedMoney(row.expense.totalCents, "CAD"),
      overall: splits.overall,
      listed: row.expense.splitMode === "even" && row.items.length > 0,
    };
  };
  const payloadOf = (form: ReceiptForm, description = "Dinner"): ExpensePayload => ({
    ...readReceipt(form, context).payload,
    payerId: people[0].id,
    description,
  });
  return {
    token: event.shareToken,
    eventId: event.id,
    people,
    context,
    charged,
    reopen,
    payloadOf,
  };
}

const shareRows = (row: ExpenseWithItems) =>
  row.shares.map((s) => [
    row.items.findIndex(({ item }) => item.id === s.lineItemId),
    s.participantId,
    s.weightType,
    s.weightValue,
    s.quantity,
  ]);

describe.skipIf(!hasDb)("a leftover split by its own shares", () => {
  it("charges what the editor previewed, new and edited", async () => {
    const { token, eventId, people, context, charged, reopen, payloadOf } = await setup(
      "Wine",
      "Nausher",
      "Sam",
      "Priya",
      "Jo",
    );
    const ids = context.peopleIds;
    const [nausher, sam, priya] = ids;
    const only = (...who: number[]) =>
      who.reduce((split, id) => togglePerson(split, id, ids), EVERYONE);
    const line = (id: number, name: string, amount: string, split = EVERYONE) => ({
      id,
      name,
      amount,
      quantity: "",
      split,
    });
    const forms: ReceiptForm[] = [
      {
        items: [],
        tax: "",
        tip: "",
        enteredTotal: "10.01",
        overall: only(nausher, sam, priya),
        listed: false,
      },
      {
        items: [line(1, "Wine", "40", only(nausher, sam)), line(2, "Pasta", "22", only(priya))],
        tax: "",
        tip: "",
        enteredTotal: "120",
        overall: EVERYONE,
        listed: false,
      },
      {
        items: [line(1, "Pie", "9.99", setShareValue(setKind(EVERYONE, "amount", ids), sam, "1"))],
        tax: "1.03",
        tip: "2.05",
        enteredTotal: "20",
        overall: only(sam, priya),
        listed: false,
      },
    ];
    const preview = async (form: ReceiptForm, expenseId?: number) => {
      const expenses = toLedgerExpenses(await queries.getExpenses(eventId));
      const split = previewReceipt(readReceipt(form, context), {
        expenseId,
        people,
        expenses,
        membersOf: context.membersOf,
      });
      return people.map((p) => split!.consumedCents.get(p.id) ?? 0);
    };
    for (const [i, form] of forms.entries()) {
      const expected = await preview(form);
      await expect(actions.saveExpenseAction(token, payloadOf(form))).resolves.toEqual({
        ok: true,
      });
      expect((await charged())[i]).toEqual(expected);
    }
    expect((await charged())[1]).toEqual([3450, 3450, 3650, 1450]);

    // Reopen the first receipt, change its total, and save it in its old place.
    const [first] = await queries.getExpenses(eventId);
    const edited = { ...reopen(first), enteredTotal: "10.03" };
    const expected = await preview(edited, first.expense.id);
    await actions.updateExpenseAction(token, first.expense.id, payloadOf(edited));
    expect((await charged())[0]).toEqual(expected);
  });

  it("keeps the leftover's rows while there is none, and uses them once the total rises", async () => {
    const { token, eventId, people, charged, reopen, payloadOf } = await setup(
      "Later",
      "Alice",
      "Bob",
      "Carol",
    );
    const [A, B] = people.map((p) => p.id);
    const equal = { weightType: "equal", weightValue: 10000 } as const;
    const payload: ExpensePayload = {
      payerId: A,
      description: "Lunch",
      taxCents: 0,
      tipCents: 0,
      totalCents: 900,
      splitMode: "itemized",
      leftover: "shares",
      items: [{ name: "Soup", amountCents: 900 }],
      shares: [
        { participantId: A, ...equal },
        { participantId: B, ...equal },
        ...people.map((p) => ({ participantId: p.id, itemIndex: 0, ...equal })),
      ],
    };
    await actions.saveExpenseAction(token, payload);
    expect(await charged()).toEqual([[300, 300, 300]]);

    const [row] = await queries.getExpenses(eventId);
    expect(row.shares.filter((s) => s.lineItemId == null).map((s) => s.participantId)).toEqual([
      A,
      B,
    ]);
    await actions.updateExpenseAction(
      token,
      row.expense.id,
      payloadOf({ ...reopen(row), enteredTotal: "19.00" }),
    );
    expect(await charged()).toEqual([[800, 800, 300]]);
  });

  it("saves an older receipt unchanged: same rows, same cents, still in proportion", async () => {
    const { token, eventId, people, charged, reopen, payloadOf } = await setup(
      "Older",
      "Alice",
      "Bob",
      "Carol",
    );
    const [A, B] = people.map((p) => p.id);
    // As saved before leftovers had shares: units, a line for nobody, and a $2.28 leftover.
    await actions.saveExpenseAction(token, {
      payerId: A,
      description: "Bar",
      taxCents: 77,
      tipCents: 101,
      totalCents: 1007,
      splitMode: "itemized",
      leftover: "proportional",
      items: [
        { name: "Nuts", amountCents: 100 },
        {
          name: "Beers",
          amountCents: 501,
          quantity: 3,
        },
      ],
      shares: [
        { participantId: A, itemIndex: 1, weightType: "percent", weightValue: 6667, quantity: 2 },
        { participantId: B, itemIndex: 1, weightType: "percent", weightValue: 3333, quantity: 1 },
      ],
    });
    const [before] = await queries.getExpenses(eventId);
    const cents = await charged();
    expect(cents[0].reduce((a, b) => a + b, 0)).toBe(1007);

    const form = reopen(before);
    expect(form.overall.who).toBe("proportional");
    await expect(
      actions.updateExpenseAction(token, before.expense.id, payloadOf(form, "Bar, renamed")),
    ).resolves.toEqual({ ok: true });
    const [after] = await queries.getExpenses(eventId);
    expect(after.expense.description).toBe("Bar, renamed");
    expect(shareRows(after)).toEqual(shareRows(before));
    expect(await charged()).toEqual(cents);
  });

  it("saves a whole split with listed items unchanged", async () => {
    const { token, eventId, people, charged, reopen, payloadOf } = await setup(
      "Listed",
      "Al",
      "Bo",
    );
    const [A, B] = people.map((p) => p.id);
    await actions.saveExpenseAction(token, {
      payerId: A,
      description: "Tacos",
      taxCents: 100,
      tipCents: 0,
      totalCents: 1001,
      splitMode: "even",
      items: [{ name: "Tacos", amountCents: 901 }],
      shares: [
        { participantId: A, weightType: "percent", weightValue: 7000 },
        { participantId: B, weightType: "percent", weightValue: 3000 },
      ],
    });
    const [before] = await queries.getExpenses(eventId);
    const cents = await charged();
    await actions.updateExpenseAction(
      token,
      before.expense.id,
      payloadOf(reopen(before), "Renamed"),
    );
    const [after] = await queries.getExpenses(eventId);
    expect(after.expense).toEqual({ ...before.expense, description: "Renamed" });
    expect(after.items.map(({ item }) => [item.name, item.amountCents])).toEqual([["Tacos", 901]]);
    expect(shareRows(after)).toEqual(shareRows(before));
    expect(await charged()).toEqual(cents);
  });

  it("turns away an editor that doesn't know about leftovers, and leaves the receipt alone", async () => {
    const { token, eventId, people } = await setup("Stale", "Alice", "Bob");
    const [A, B] = people.map((p) => p.id);
    const equal = { weightType: "equal", weightValue: 10000 } as const;
    const payload: ExpensePayload = {
      payerId: A,
      description: "Dinner",
      taxCents: 0,
      tipCents: 0,
      totalCents: 1000,
      splitMode: "itemized",
      leftover: "shares",
      items: [{ name: "Soup", amountCents: 400 }],
      shares: [
        { participantId: B, ...equal },
        { participantId: A, itemIndex: 0, ...equal },
      ],
    };
    await actions.saveExpenseAction(token, payload);
    const [before] = await queries.getExpenses(eventId);

    const { leftover: _, ...stale } = payload;
    const outdated = { ok: false, code: "editor_outdated" };
    const { id } = before.expense;
    await expect(actions.updateExpenseAction(token, id, stale)).resolves.toEqual(outdated);
    await expect(actions.saveExpenseAction(token, stale)).resolves.toEqual(outdated);
    // The field has to agree with the shares, or a leftover split could still be lost.
    for (const bad of [
      { ...payload, leftover: "proportional" as const },
      { ...payload, shares: payload.shares.slice(1) },
    ]) {
      await expect(actions.updateExpenseAction(token, id, bad)).rejects.toThrow("Leftover split");
    }
    expect(await queries.getExpenses(eventId)).toEqual([before]);
  });
});
