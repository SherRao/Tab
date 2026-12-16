import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import type { ExpensePayload } from "@/lib/actions";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const owner = {
  email: "split-mode-owner@test.dev",
  username: "splitmodeowner",
  displayName: "Owner",
};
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

describe.skipIf(!hasDb)("expense split mode validation", () => {
  async function setup() {
    const { event, participants } = await queries.createEventRecord(
      "Split mode",
      ["Alice", "Bob"],
      ownerId,
    );
    const payload: ExpensePayload = {
      payerId: participants[0].id,
      description: "Dinner",
      taxCents: 0,
      tipCents: 0,
      totalCents: 1000,
      splitMode: "even",
      items: [],
      shares: participants.map((p) => ({
        participantId: p.id,
        weightType: "equal",
        weightValue: 1,
      })),
    };
    return { event, payload };
  }

  it("rejects an invalid split mode on save", async () => {
    const { event, payload } = await setup();
    const bad = { ...payload, splitMode: "bogus" } as unknown as ExpensePayload;
    await expect(actions.saveExpenseAction(event.shareToken, bad)).rejects.toThrow(
      "Invalid split mode",
    );
    expect(await queries.getExpenses(event.id)).toHaveLength(0);
  });

  it("rejects an invalid split mode on update and leaves the expense unchanged", async () => {
    const { event, payload } = await setup();
    expect(await actions.saveExpenseAction(event.shareToken, payload)).toMatchObject({
      ok: true,
    });
    const [before] = await queries.getExpenses(event.id);

    const bad = {
      ...payload,
      description: "Tampered",
      totalCents: 9999,
      splitMode: "bogus",
    } as unknown as ExpensePayload;
    await expect(
      actions.updateExpenseAction(event.shareToken, before.expense.id, bad),
    ).rejects.toThrow("Invalid split mode");

    const after = await queries.getExpenses(event.id);
    expect(after).toHaveLength(1);
    expect(after[0].expense).toEqual(before.expense);
    expect(after[0].expense.splitMode).toBe("even");
  });
});
