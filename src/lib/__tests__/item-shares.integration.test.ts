import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";
import { buildItemShares } from "@/lib/item-shares";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

let ownerId = 0;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({
    id: ownerId,
    email: "item-shares-owner@test.dev",
    username: "itemsharesowner",
    displayName: "Owner",
  });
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
  const [owner] = await dbModule.db
    .insert(schema.users)
    .values({
      email: "item-shares-owner@test.dev",
      username: "itemsharesowner",
      displayName: "Owner",
    })
    .returning();
  ownerId = owner.id;
});

/** A "Beers" line ($9.00, 3 units) as the editor submits it. */
function beersPayload(A: number, B: number, units: Record<number, number>, description = "Bar") {
  const items = [
    {
      name: "Beers",
      amountCents: 900,
      quantity: 3,
      participantIds: [A, B],
      participantQuantities: units,
    },
  ];
  return {
    payerId: A,
    description,
    taxCents: 0,
    tipCents: 0,
    totalCents: 900,
    splitMode: "itemized" as const,
    leftover: "proportional" as const,
    items,
    shares: buildItemShares(items),
  };
}

describe.skipIf(!hasDb)("item-level shares are the one record of assignments", () => {
  it("stores units and reads assignees and units back from expense_shares", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Units Night",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);

    await actions.saveExpenseAction(event.shareToken, beersPayload(A, B, { [A]: 2, [B]: 1 }));
    let [row] = await queries.getExpenses(event.id);
    expect(row.items[0].participantIds).toEqual([A, B]);
    expect(row.items[0].participantQuantities).toEqual({ [A]: 2, [B]: 1 });
    expect(
      (
        await dbModule.db
          .select({ q: schema.expenseShares.quantity })
          .from(schema.expenseShares)
          .where(eq(schema.expenseShares.expenseId, row.expense.id))
          .orderBy(schema.expenseShares.id)
      ).map((r) => r.q),
    ).toEqual([2, 1]);

    // Editing only the description saves every unit back unchanged.
    const reopened = row.items.map((i) => ({
      name: i.item.name,
      amountCents: i.item.amountCents,
      quantity: i.item.quantity,
      participantIds: i.participantIds,
      participantQuantities: i.participantQuantities,
    }));
    await actions.updateExpenseAction(event.shareToken, row.expense.id, {
      ...beersPayload(A, B, {}, "Bar crawl"),
      items: reopened,
      shares: buildItemShares(reopened),
    });
    [row] = await queries.getExpenses(event.id);
    expect(row.expense.description).toBe("Bar crawl");
    expect(row.items[0].participantQuantities).toEqual({ [A]: 2, [B]: 1 });
  });

  it("shows an assignee with no units as 0, matching the 0 cents they are charged", async () => {
    const { event, participants } = await queries.createEventRecord(
      "No Units",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    await actions.saveExpenseAction(event.shareToken, beersPayload(A, B, { [A]: 3 }));
    const [row] = await queries.getExpenses(event.id);
    expect(row.items[0].participantIds).toEqual([A, B]);
    expect(row.items[0].participantQuantities).toEqual({ [A]: 3, [B]: 0 });
    expect(
      row.shares.filter((s) => s.lineItemId != null).map((s) => [s.participantId, s.weightValue]),
    ).toEqual([
      [A, 10000],
      [B, 0],
    ]);
  });

  it("derives item shares when a caller sends only participantIds", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Ids Only",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    await actions.saveExpenseAction(event.shareToken, {
      ...beersPayload(A, B, { [A]: 2, [B]: 1 }),
      shares: [],
    });
    const [row] = await queries.getExpenses(event.id);
    expect(row.shares.map((s) => [s.participantId, s.weightType, s.weightValue])).toEqual([
      [A, "percent", 6667],
      [B, "percent", 3333],
    ]);
  });

  it("rejects units that are negative, fractional, or above the line's quantity", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Bad Units",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    for (const bad of [-1, 1.5]) {
      const payload = beersPayload(A, B, { [A]: 2, [B]: 1 });
      payload.shares[0] = { ...payload.shares[0], quantity: bad };
      await expect(actions.saveExpenseAction(event.shareToken, payload)).rejects.toThrow(
        "Share quantity is out of range",
      );
    }
    const over = beersPayload(A, B, { [A]: 2, [B]: 1 });
    over.shares[0] = { ...over.shares[0], quantity: 4 };
    await expect(actions.saveExpenseAction(event.shareToken, over)).resolves.toEqual({
      ok: false,
      code: "units_exceed_quantity",
    });
    expect(await queries.getExpenses(event.id)).toHaveLength(0);
  });

  it("rejects a negative or fractional line quantity on save and update", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Bad Quantity",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    const good = beersPayload(A, B, {});
    const bad = (quantity: number) => ({ ...good, items: [{ ...good.items[0], quantity }] });
    const message = "Line item quantity must be a whole number, zero or more";

    for (const quantity of [-1, 1.5]) {
      await expect(actions.saveExpenseAction(event.shareToken, bad(quantity))).rejects.toThrow(
        message,
      );
    }
    expect(await queries.getExpenses(event.id)).toHaveLength(0);

    await actions.saveExpenseAction(event.shareToken, good);
    const [{ expense }] = await queries.getExpenses(event.id);
    await expect(
      actions.updateExpenseAction(event.shareToken, expense.id, bad(-1)),
    ).rejects.toThrow(message);
    const [row] = await queries.getExpenses(event.id);
    expect(row.items[0].item.quantity).toBe(3);
  });

  it("rejects units on a share that isn't a participant's per-unit share", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Stray Units",
      ["Alice", "Bob"],
      ownerId,
    );
    const [A, B] = participants.map((p) => p.id);
    const payload = beersPayload(A, B, {});
    // No units entered, so the line splits equally; units on it would disagree.
    expect(payload.shares[0].weightType).toBe("equal");
    payload.shares[0] = { ...payload.shares[0], quantity: 2 };
    await expect(actions.saveExpenseAction(event.shareToken, payload)).rejects.toThrow(
      "Share quantity is only valid on a participant's per-unit share",
    );
  });

  it("stores a line assigned to a group and reads the group back", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Group Line",
      ["Alice", "Bob", "Carol"],
      ownerId,
    );
    const [A, B, C] = participants.map((p) => p.id);
    const created = await actions.createGroupAction(event.shareToken, "Couple", [B, C]);
    if (!created.ok) throw new Error("group not created");
    const items = [
      {
        name: "Pie",
        amountCents: 1000,
        participantIds: [A],
        groupIds: [created.id],
        quantity: 0,
        participantQuantities: {},
      },
    ];
    await actions.saveExpenseAction(event.shareToken, {
      payerId: A,
      description: "Dessert",
      taxCents: 0,
      tipCents: 0,
      totalCents: 1000,
      splitMode: "itemized",
      leftover: "proportional",
      items,
      shares: buildItemShares(items),
    });
    const [row] = await queries.getExpenses(event.id);
    expect(row.items[0].participantIds).toEqual([A]);
    expect(row.items[0].groupIds).toEqual([created.id]);
    expect(await actions.deleteGroupAction(event.shareToken, created.id)).toMatchObject({
      ok: false,
    });
  });
});
