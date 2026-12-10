import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq, inArray, sql } from "drizzle-orm";
import { hasDb } from "./test-db";
import { buildItemShares } from "@/lib/item-shares";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

let ownerId = 0;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({
    id: ownerId,
    email: "backfill-owner@test.dev",
    username: "backfillowner",
    displayName: "Owner",
  });
  return { ...actual, requireSession: async () => user(), getSessionUser: async () => user() };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let ledger: typeof import("@/lib/ledger");

const backfillSql = readFileSync(
  path.join(__dirname, "../../../drizzle/0012_backfill_item_shares.sql"),
  "utf8",
);

async function runBackfill() {
  for (const statement of backfillSql.split("--> statement-breakpoint")) {
    if (statement.replace(/--.*$/gm, "").trim()) {
      await dbModule.db.execute(sql.raw(statement));
    }
  }
}

type ExpenseRows = Awaited<ReturnType<typeof import("@/lib/queries").getExpenses>>;

/** Consumed cents per participant for one stored expense, through the ledger. */
function consumption(participantIds: number[], rows: ExpenseRows, expenseId: number) {
  const row = rows.find((r) => r.expense.id === expenseId)!;
  const { consumedCents } = ledger.computeConsumption(
    participantIds.map((id) => ({ id, name: String(id) })),
    [
      {
        payerId: row.expense.payerId,
        taxCents: row.expense.taxCents,
        tipCents: row.expense.tipCents,
        totalCents: row.expense.totalCents,
        splitMode: row.expense.splitMode as "itemized" | "even",
        lineItems: row.items.map((i) => ({
          id: i.item.id,
          name: i.item.name,
          amountCents: i.item.amountCents,
          participantIds: i.participantIds,
        })),
        shares: row.shares.map((s) => ({
          participantId: s.participantId ?? undefined,
          groupId: s.groupId ?? undefined,
          lineItemId: s.lineItemId,
          weightType: s.weightType,
          weightValue: s.weightValue,
        })),
      },
    ],
  );
  return participantIds.map((id) => consumedCents.get(id) ?? 0);
}

async function sharesOf(expenseId: number) {
  return dbModule.db
    .select({
      participantId: schema.expenseShares.participantId,
      lineItemId: schema.expenseShares.lineItemId,
      weightType: schema.expenseShares.weightType,
      weightValue: schema.expenseShares.weightValue,
      quantity: schema.expenseShares.quantity,
    })
    .from(schema.expenseShares)
    .where(eq(schema.expenseShares.expenseId, expenseId))
    .orderBy(schema.expenseShares.lineItemId, schema.expenseShares.participantId);
}

/** Insert an expense the way the app stored it before item-level shares. */
async function insertLegacyItemized(
  eventId: number,
  payerId: number,
  items: { name: string; amountCents: number; quantity: number; assignees: [number, number][] }[],
) {
  const totalCents = items.reduce((sum, i) => sum + i.amountCents, 0);
  const [expense] = await dbModule.db
    .insert(schema.expenses)
    .values({ eventId, payerId, taxCents: 0, tipCents: 0, totalCents, splitMode: "itemized" })
    .returning();
  const itemIds: number[] = [];
  for (const item of items) {
    const [row] = await dbModule.db
      .insert(schema.lineItems)
      .values({
        expenseId: expense.id,
        name: item.name,
        amountCents: item.amountCents,
        quantity: item.quantity,
      })
      .returning();
    itemIds.push(row.id);
    if (item.assignees.length) {
      await dbModule.db.insert(schema.lineItemShares).values(
        item.assignees.map(([participantId, quantity]) => ({
          lineItemId: row.id,
          participantId,
          quantity,
        })),
      );
    }
  }
  return { expenseId: expense.id, itemIds };
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  ledger = await import("@/lib/ledger");
  const [owner] = await dbModule.db
    .insert(schema.users)
    .values({
      email: "backfill-owner@test.dev",
      username: "backfillowner",
      displayName: "Owner",
    })
    .returning();
  ownerId = owner.id;
});

describe.skipIf(!hasDb)("backfill item-level shares", () => {
  it("converts legacy itemized expenses and leaves the rest alone", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Backfill Trip",
      ["Alice", "Bob", "Carol"],
      ownerId,
    );
    const [A, B, C] = participants.map((p) => p.id);
    const everyone = [A, B, C];

    const legacyItems = [
      {
        name: "Beers",
        amountCents: 900,
        quantity: 3,
        assignees: [
          [A, 2],
          [B, 1],
        ],
      },
      {
        name: "Wine",
        amountCents: 3000,
        quantity: 0,
        assignees: [
          [A, 1],
          [B, 1],
        ],
      },
      { name: "Bread", amountCents: 500, quantity: 0, assignees: [] },
      {
        name: "Pie",
        amountCents: 1000,
        quantity: 3,
        assignees: [
          [A, 1],
          [B, 1],
          [C, 1],
        ],
      },
    ] satisfies Parameters<typeof insertLegacyItemized>[2];

    // 1. Saved before expense_shares existed: line_item_shares only.
    const preShares = await insertLegacyItemized(event.id, A, legacyItems);

    // 2. Saved with the mis-scoped bug: total-level rows only.
    const bugWindow = await insertLegacyItemized(event.id, A, [
      { name: "Salad", amountCents: 1200, quantity: 0, assignees: [[A, 1]] },
    ]);
    await dbModule.db.insert(schema.expenseShares).values(
      everyone.map((participantId) => ({
        expenseId: bugWindow.expenseId,
        participantId,
        lineItemId: null,
        weightType: "equal" as const,
        weightValue: 10000,
      })),
    );

    // 3 and 4. Already correct: an itemized and an "As a total" expense.
    await actions.saveExpenseAction(event.shareToken, {
      payerId: B,
      description: "Tacos",
      taxCents: 0,
      tipCents: 0,
      totalCents: 2400,
      splitMode: "itemized",
      items: [{ name: "Tacos", amountCents: 2400, participantIds: [A, B] }],
      shares: [],
    });
    await actions.saveExpenseAction(event.shareToken, {
      payerId: C,
      description: "Cab",
      taxCents: 0,
      tipCents: 0,
      totalCents: 1000,
      splitMode: "even",
      items: [],
      shares: everyone.map((participantId) => ({
        participantId,
        weightType: "equal" as const,
        weightValue: 10000,
      })),
    });
    // The same receipt as (1), entered today, for comparison.
    await actions.saveExpenseAction(event.shareToken, {
      payerId: A,
      description: "Today",
      taxCents: 0,
      tipCents: 0,
      totalCents: 5400,
      splitMode: "itemized",
      items: legacyItems.map((i) => ({
        name: i.name,
        amountCents: i.amountCents,
        quantity: i.quantity,
        participantIds: i.assignees.map(([id]) => id),
        participantQuantities: Object.fromEntries(i.assignees),
      })),
      shares: [],
    });

    const before = await queries.getExpenses(event.id);
    const [tacosId, cabId, todayId] = before.slice(-3).map((r) => r.expense.id);
    const untouchedBefore = {
      tacos: await sharesOf(tacosId),
      cab: await sharesOf(cabId),
      tacosCents: consumption(everyone, before, tacosId),
      cabCents: consumption(everyone, before, cabId),
    };

    await runBackfill();
    const after = await queries.getExpenses(event.id);

    // (1) Per-unit lines keep units, plain lines split equally, unassigned stays unassigned.
    const [beers, wine, , pie] = preShares.itemIds;
    expect(await sharesOf(preShares.expenseId)).toEqual([
      {
        participantId: A,
        lineItemId: beers,
        weightType: "percent",
        weightValue: 6667,
        quantity: 2,
      },
      {
        participantId: B,
        lineItemId: beers,
        weightType: "percent",
        weightValue: 3333,
        quantity: 1,
      },
      {
        participantId: A,
        lineItemId: wine,
        weightType: "equal",
        weightValue: 10000,
        quantity: null,
      },
      {
        participantId: B,
        lineItemId: wine,
        weightType: "equal",
        weightValue: 10000,
        quantity: null,
      },
      { participantId: A, lineItemId: pie, weightType: "percent", weightValue: 3333, quantity: 1 },
      { participantId: B, lineItemId: pie, weightType: "percent", weightValue: 3333, quantity: 1 },
      { participantId: C, lineItemId: pie, weightType: "percent", weightValue: 3333, quantity: 1 },
    ]);
    // Beers 600/300/0, Wine 1500/1500/0, Bread (unassigned) 167/167/166,
    // Pie 334/333/333 — the extra cent goes to the first listed.
    expect(consumption(everyone, after, preShares.expenseId)).toEqual([2601, 2300, 499]);
    expect(consumption(everyone, after, preShares.expenseId)).toEqual(
      consumption(everyone, after, todayId),
    );

    // (2) Total-level rows are gone; only Alice had the salad.
    expect(await sharesOf(bugWindow.expenseId)).toEqual([
      {
        participantId: A,
        lineItemId: bugWindow.itemIds[0],
        weightType: "equal",
        weightValue: 10000,
        quantity: null,
      },
    ]);
    expect(consumption(everyone, after, bugWindow.expenseId)).toEqual([1200, 0, 0]);

    // (3, 4) Unchanged to the cent.
    expect(await sharesOf(tacosId)).toEqual(untouchedBefore.tacos);
    expect(await sharesOf(cabId)).toEqual(untouchedBefore.cab);
    expect(consumption(everyone, after, tacosId)).toEqual(untouchedBefore.tacosCents);
    expect(consumption(everyone, after, cabId)).toEqual(untouchedBefore.cabCents);

    // Re-running inserts nothing.
    const ids = after.map((r) => r.expense.id);
    const count = async () =>
      (
        await dbModule.db
          .select({ id: schema.expenseShares.id })
          .from(schema.expenseShares)
          .where(inArray(schema.expenseShares.expenseId, ids))
      ).length;
    const rowsBefore = await count();
    await runBackfill();
    expect(await count()).toBe(rowsBefore);
  });
  it("recovers units on per-unit rows saved since 0002, so re-saving keeps the split", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Units Recovery",
      ["Alice", "Bob", "Carol"],
      ownerId,
    );
    const [A, B, C] = participants.map((p) => p.id);
    const everyone = [A, B, C];

    // The shape the app saved before this change: "Beers" ($9.00, quantity 3),
    // Alice 2 units, Bob 1, Carol assigned with no units. line_item_shares
    // stored Carol's missing units as 1; expense_shares holds the weights
    // with no quantity.
    const saved = await insertLegacyItemized(event.id, A, [
      {
        name: "Beers",
        amountCents: 900,
        quantity: 3,
        assignees: [
          [A, 2],
          [B, 1],
          [C, 1],
        ],
      },
    ]);
    const beers = saved.itemIds[0];
    await dbModule.db.insert(schema.expenseShares).values(
      [
        [A, 6667],
        [B, 3333],
        [C, 0],
      ].map(([participantId, weightValue]) => ({
        expenseId: saved.expenseId,
        participantId,
        lineItemId: beers,
        weightType: "percent" as const,
        weightValue,
      })),
    );
    const before = consumption(everyone, await queries.getExpenses(event.id), saved.expenseId);
    expect(before).toEqual([600, 300, 0]);

    await runBackfill();

    // Units come back from the weights (Carol 0, not line_item_shares' 1),
    // and nothing about the split moves.
    expect((await sharesOf(saved.expenseId)).map((s) => [s.weightValue, s.quantity])).toEqual([
      [6667, 2],
      [3333, 1],
      [0, 0],
    ]);
    const [row] = await queries.getExpenses(event.id);
    expect(row.items[0].participantQuantities).toEqual({ [A]: 2, [B]: 1, [C]: 0 });
    expect(consumption(everyone, [row], saved.expenseId)).toEqual(before);

    // Reopening it in the editor and saving rebuilds exactly the same weights.
    const reopened = row.items.map((i) => ({
      participantIds: i.participantIds,
      quantity: i.item.quantity,
      participantQuantities: i.participantQuantities,
    }));
    expect(buildItemShares(reopened).map((s) => s.weightValue)).toEqual([6667, 3333, 0]);
  });

  it("rounds per-unit weights exactly as buildItemShares does", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Rounding",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    // 57 of 800 is where numeric rounding (713) and Math.round (712) part ways.
    const saved = await insertLegacyItemized(event.id, A, [
      {
        name: "Nuts",
        amountCents: 8000,
        quantity: 800,
        assignees: [
          [A, 57],
          [B, 743],
        ],
      },
    ]);
    await runBackfill();
    const expected = buildItemShares([
      { participantIds: [A, B], quantity: 800, participantQuantities: { [A]: 57, [B]: 743 } },
    ]);
    expect((await sharesOf(saved.expenseId)).map((s) => s.weightValue)).toEqual(
      expected.map((s) => s.weightValue),
    );
  });
  it("survives malformed old rows without overflowing", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Malformed",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    // Pre-shares: units far above the line's quantity.
    const legacy = await insertLegacyItemized(event.id, A, [
      {
        name: "Odd",
        amountCents: 100,
        quantity: 2,
        assignees: [
          [A, 2_000_000_000],
          [B, 1],
        ],
      },
    ]);
    // Since-0002: an out-of-range percent weight on a huge quantity.
    const crafted = await insertLegacyItemized(event.id, A, [
      { name: "Huge", amountCents: 100, quantity: 1_000_000, assignees: [[A, 1]] },
    ]);
    await dbModule.db.insert(schema.expenseShares).values({
      expenseId: crafted.expenseId,
      participantId: A,
      lineItemId: crafted.itemIds[0],
      weightType: "percent",
      weightValue: 100_000_000,
    });

    await runBackfill();

    // Units are capped at the line's quantity, as the editor would.
    expect((await sharesOf(legacy.expenseId)).map((s) => [s.weightValue, s.quantity])).toEqual([
      [10000, 2],
      [5000, 1],
    ]);
    // The out-of-range row is left without units rather than failing the migration.
    expect((await sharesOf(crafted.expenseId)).map((s) => s.quantity)).toEqual([null]);
  });
});
