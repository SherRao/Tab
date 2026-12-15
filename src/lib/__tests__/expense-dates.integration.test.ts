import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";
import type { ExpensePayload } from "@/lib/actions";
import {
  computeConsumption,
  computeNetBalances,
  computeParticipantBreakdown,
  directTransfers,
  simplifyDebts,
} from "@/lib/ledger";
import { toLedgerExpenses } from "@/lib/ledger-input";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const owner = {
  email: "expense-dates-owner@test.dev",
  username: "expensedatesowner",
  displayName: "Owner",
};
let ownerId = 0;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({ id: ownerId, ...owner });
  return { ...actual, requireSession: async () => user(), getSessionUser: async () => user() };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const [user] = await dbModule.db.insert(schema.users).values(owner).returning();
  ownerId = user.id;
});

async function newTab(names = ["Alice", "Bob"]) {
  const { event, participants } = await queries.createEventRecord("Dated", names, ownerId);
  const people = participants.map((p) => ({ id: p.id, name: p.name }));

  function payload(description: string, dates: Partial<ExpensePayload> = {}): ExpensePayload {
    return {
      payerId: people[0].id,
      description,
      taxCents: 0,
      tipCents: 0,
      totalCents: 1000,
      splitMode: "even",
      items: [],
      shares: people.map((p) => ({ participantId: p.id, weightType: "equal", weightValue: 1 })),
      ...dates,
    };
  }
  const rows = () => queries.getExpenses(event.id);
  const find = async (description: string) =>
    (await rows()).find((r) => r.expense.description === description)!.expense;

  return {
    people,
    payload,
    rows,
    find,
    add: async (description: string, dates?: Partial<ExpensePayload>) => {
      expect(
        await actions.saveExpenseAction(event.shareToken, payload(description, dates)),
      ).toMatchObject({ ok: true });
    },
    update: async (description: string, dates?: Partial<ExpensePayload>) =>
      actions.updateExpenseAction(
        event.shareToken,
        (await find(description)).id,
        payload(description, dates),
      ),
    save: (next: ExpensePayload) => actions.saveExpenseAction(event.shareToken, next),
    enteredAt: async (description: string, createdAt: string) =>
      dbModule.db
        .update(schema.expenses)
        .set({ createdAt: new Date(createdAt) })
        .where(eq(schema.expenses.id, (await find(description)).id)),
    order: async () => (await rows()).map((r) => r.expense.description),
  };
}

describe.skipIf(!hasDb)("saving a purchase date", () => {
  it("stores a date and time, a date alone, or neither", async () => {
    const tab = await newTab();
    await tab.add("both", { occurredOn: "2026-07-04", occurredTime: "19:42" });
    await tab.add("date", { occurredOn: "2026-07-04", occurredTime: null });
    await tab.add("blank", { occurredOn: "", occurredTime: "" });
    await tab.add("missing");
    expect(await tab.find("both")).toMatchObject({
      occurredOn: "2026-07-04",
      occurredTime: "19:42:00",
    });
    expect(await tab.find("date")).toMatchObject({ occurredOn: "2026-07-04", occurredTime: null });
    expect(await tab.find("blank")).toMatchObject({ occurredOn: null, occurredTime: null });
    expect(await tab.find("missing")).toMatchObject({ occurredOn: null, occurredTime: null });
  });

  it("sets, changes, and clears the date on edit without touching createdAt", async () => {
    const tab = await newTab();
    await tab.add("r");
    await tab.enteredAt("r", "2026-07-05T12:00:00Z");
    const { createdAt } = await tab.find("r");

    for (const [occurredOn, occurredTime, storedTime] of [
      ["2026-07-04", "19:42", "19:42:00"],
      ["2025-01-31", null, null],
      [null, null, null],
    ]) {
      expect(await tab.update("r", { occurredOn, occurredTime })).toMatchObject({ ok: true });
      expect(await tab.find("r")).toMatchObject({
        occurredOn,
        occurredTime: storedTime,
        createdAt,
      });
    }
  });

  it.each([
    ["an impossible day", { occurredOn: "2026-02-30" }],
    ["a two-digit year", { occurredOn: "0026-07-04" }],
    ["an impossible time", { occurredOn: "2026-07-04", occurredTime: "24:00" }],
    ["a time without a date", { occurredTime: "19:42" }],
  ])("refuses %s and saves nothing", async (_label, dates) => {
    const tab = await newTab();
    const original = { occurredOn: "2026-07-01", occurredTime: "08:15" };
    await tab.add("kept", original);
    await expect(tab.save(tab.payload("refused", dates))).rejects.toThrow("Invalid purchase");
    await expect(tab.update("kept", { totalCents: 2000, ...dates })).rejects.toThrow(
      "Invalid purchase",
    );
    expect(await tab.order()).toEqual(["kept"]);
    expect(await tab.find("kept")).toMatchObject({
      totalCents: 1000,
      occurredOn: "2026-07-01",
      occurredTime: "08:15:00",
    });
  });

  it("is backed by a database check on a time without a date", async () => {
    const tab = await newTab();
    await tab.add("r");
    const { id } = await tab.find("r");
    await expect(
      dbModule.db
        .update(schema.expenses)
        .set({ occurredTime: "19:42" })
        .where(eq(schema.expenses.id, id)),
    ).rejects.toMatchObject({ cause: { constraint_name: "expenses_occurred_check" } });
  });
});

describe.skipIf(!hasDb)("receipts are listed by when they happened", () => {
  it("puts a late-entered dinner before the next day's lunch, in the breakdown too", async () => {
    const tab = await newTab();
    await tab.add("Wednesday lunch", { occurredOn: "2026-07-08" });
    await tab.add("Tuesday dinner", { occurredOn: "2026-07-07", occurredTime: "19:42" });
    expect(await tab.order()).toEqual(["Tuesday dinner", "Wednesday lunch"]);

    const ledger = toLedgerExpenses(await tab.rows());
    const { items } = computeParticipantBreakdown(tab.people, ledger, tab.people[1].id);
    expect(items.map((i) => i.expenseId)).toEqual([
      (await tab.find("Tuesday dinner")).id,
      (await tab.find("Wednesday lunch")).id,
    ]);
  });

  it("orders one day by time, with the untimed receipt first", async () => {
    const tab = await newTab();
    await tab.add("19:42", { occurredOn: "2026-07-04", occurredTime: "19:42" });
    await tab.add("08:15", { occurredOn: "2026-07-04", occurredTime: "08:15" });
    await tab.add("untimed", { occurredOn: "2026-07-04" });
    expect(await tab.order()).toEqual(["untimed", "08:15", "19:42"]);
  });

  it("places an undated receipt by when it was entered, in UTC", async () => {
    const tab = await newTab();
    await tab.add("undated");
    await tab.enteredAt("undated", "2026-07-05T01:30:00Z");
    await tab.add("July 5, 2 AM", { occurredOn: "2026-07-05", occurredTime: "02:00" });
    await tab.add("July 5, 1 AM", { occurredOn: "2026-07-05", occurredTime: "01:00" });
    await tab.add("July 4", { occurredOn: "2026-07-04" });
    expect(await tab.order()).toEqual(["July 4", "July 5, 1 AM", "undated", "July 5, 2 AM"]);
  });

  it("keeps entry order for ties", async () => {
    const tab = await newTab();
    await tab.add("first", { occurredOn: "2026-07-04" });
    await tab.add("second", { occurredOn: "2026-07-04" });
    // An update can move a row on disk; the order must not follow it.
    await tab.update("first", { occurredOn: "2026-07-04" });
    expect(await tab.order()).toEqual(["first", "second"]);
  });

  it("keeps entry order when nothing is dated", async () => {
    const tab = await newTab();
    for (const name of ["a", "b", "c"]) await tab.add(name);
    expect(await tab.order()).toEqual(["a", "b", "c"]);
  });
});

describe.skipIf(!hasDb)("purchase dates never affect money", () => {
  it("keeps the remainder cents and payments when receipts reorder", async () => {
    const tab = await newTab(["Alice", "Bob", "Carol"]);
    const [alice, bob, carol] = tab.people.map((p) => p.id);
    await tab.add("1000");
    await tab.add("500", { totalCents: 500 });

    async function expectMoney() {
      const ledger = toLedgerExpenses(await tab.rows());
      expect(computeConsumption(tab.people, ledger).consumedCents).toEqual(
        new Map([
          [alice, 501],
          [bob, 500],
          [carol, 499],
        ]),
      );
      const payments = [
        { fromId: bob, toId: alice, amountCents: 500 },
        { fromId: carol, toId: alice, amountCents: 499 },
      ];
      expect(simplifyDebts(computeNetBalances(tab.people, ledger))).toEqual(payments);
      expect(directTransfers(tab.people, ledger)).toEqual(payments);
    }

    expect(await tab.order()).toEqual(["1000", "500"]);
    await expectMoney();
    await tab.update("1000", { occurredOn: "2026-07-05" });
    await tab.update("500", { totalCents: 500, occurredOn: "2026-07-04", occurredTime: "19:42" });
    expect(await tab.order()).toEqual(["500", "1000"]);
    await expectMoney();
  });
});
