import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import type { ExpensePayload } from "@/lib/actions";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

let userId: number;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireSession: async () => ({
      id: userId,
      email: "action-errors@test.dev",
      username: "actionerrors",
      displayName: "Owner",
    }),
  };
});

let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");

beforeAll(async () => {
  if (!hasDb) return;
  const dbModule = await import("@/db");
  await dbModule.runMigrations();
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const schema = await import("@/db/schema");
  const [user] = await dbModule.db
    .insert(schema.users)
    .values({ email: "action-errors@test.dev", username: "actionerrors", displayName: "Owner" })
    .returning();
  userId = user.id;
});

async function setup() {
  const { event, participants } = await queries.createEventRecord(
    "Errors",
    ["Alice", "Bob"],
    userId,
  );
  const [A, B] = participants.map((p) => p.id);
  const payload: ExpensePayload = {
    payerId: A,
    description: "Dinner",
    taxCents: 0,
    tipCents: 0,
    totalCents: 1000,
    splitMode: "even",
    items: [],
    shares: [{ participantId: A, weightType: "equal", weightValue: 10000 }],
  };
  return { event, token: event.shareToken, A, B, payload };
}

const rejected = (code: string) => ({ ok: false, code });

describe.skipIf(!hasDb)("actions return a code for rejections a person can hit", () => {
  it("rejects oversized receipts and writes nothing", async () => {
    const { event, token, payload } = await setup();
    const item = { name: "Dish", amountCents: 1, participantIds: [] };
    const cases: [Partial<ExpensePayload>, string][] = [
      [{ description: "x".repeat(201) }, "description_too_long"],
      [{ items: Array.from({ length: 201 }, () => item) }, "too_many_items"],
      [{ items: [{ ...item, name: "x".repeat(101) }] }, "item_name_too_long"],
      [{ splitMode: "itemized", items: [] }, "items_required"],
      [{ taxCents: -500 }, "expense_amount_out_of_range"],
      [{ items: [{ ...item, amountCents: 100_000_001 }] }, "expense_amount_out_of_range"],
    ];
    for (const [patch, code] of cases) {
      await expect(actions.saveExpenseAction(token, { ...payload, ...patch })).resolves.toEqual(
        rejected(code),
      );
    }
    expect(await queries.getExpenses(event.id)).toEqual([]);
  });

  it("rolls the whole save back when a selected group was deleted", async () => {
    const { event, token, A, payload } = await setup();
    const group = await actions.createGroupAction(token, "Car", [A]);
    if (!group.ok) throw new Error(group.code);
    await actions.deleteGroupAction(token, group.id);
    await expect(
      actions.saveExpenseAction(token, {
        ...payload,
        shares: [{ groupId: group.id, weightType: "equal", weightValue: 10000 }],
      }),
    ).resolves.toEqual(rejected("split_group_not_found"));
    expect(await queries.getExpenses(event.id)).toEqual([]);
  });

  it("reports a receipt, payment, group, or tab that is gone", async () => {
    const { token, A, B, payload } = await setup();
    await expect(actions.updateExpenseAction(token, 0, payload)).resolves.toEqual(
      rejected("expense_not_found"),
    );
    await expect(actions.updatePaymentAction(token, 0, { amountCents: 1 })).resolves.toEqual(
      rejected("payment_not_found"),
    );
    await expect(actions.deletePaymentAction(token, 0)).resolves.toEqual(
      rejected("payment_not_found"),
    );
    await expect(actions.deleteGroupAction(token, 0)).resolves.toEqual(rejected("group_not_found"));
    const gone = "no-such-token";
    for (const result of [
      actions.saveExpenseAction(gone, payload),
      actions.updateExpenseAction(gone, 0, payload),
      actions.createGroupAction(gone, "Car", [A]),
      actions.updateGroupAction(gone, 0, "Car", [A]),
      actions.deleteGroupAction(gone, 0),
      actions.createPaymentAction(gone, { toParticipantId: B, amountCents: 1 }),
      actions.updatePaymentAction(gone, 0, { amountCents: 1 }),
      actions.deletePaymentAction(gone, 0),
    ]) {
      await expect(result).resolves.toEqual(rejected("event_not_found"));
    }
  });
});
