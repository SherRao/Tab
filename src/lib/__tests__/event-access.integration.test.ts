import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

const session = vi.hoisted(() => ({ userId: 0 }));
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({ id: session.userId, displayName: "Viewer", username: "viewer" });
  return { ...actual, requireSession: async () => user(), getSessionUser: async () => user() };
});

let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let ownerId: number;
let strangerId: number;

beforeAll(async () => {
  if (!hasDb) return;
  const { db, runMigrations } = await import("@/db");
  await runMigrations();
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  const { users } = await import("@/db/schema");
  const rows = await db
    .insert(users)
    .values([
      { email: "access-owner@test.dev", username: "accessowner", displayName: "Owner" },
      { email: "access-other@test.dev", username: "accessother", displayName: "Other" },
    ])
    .returning();
  [ownerId, strangerId] = rows.map((r) => r.id);
});

/** A tab with two guests and one $10.00 expense and group, made by the owner. */
async function seedTab() {
  const { event } = await queries.createEventRecord("Access", ["Ann", "Ben"], ownerId);
  const token = event.shareToken;
  const [ann, ben] = (await queries.getEventByToken(token))!.participants.map((p) => p.id);
  const payload = {
    payerId: ann,
    description: "Dinner",
    taxCents: 0,
    tipCents: 0,
    totalCents: 1000,
    splitMode: "even" as const,
    items: [],
    shares: [],
  };
  session.userId = ownerId;
  expect(await actions.saveExpenseAction(token, payload)).toEqual({ ok: true });
  const group = await actions.createGroupAction(token, "Pair", [ann, ben]);
  if (!group.ok) throw new Error(group.code);
  const expenseId = (await queries.getExpenses(event.id))[0].expense.id;
  return { eventId: event.id, token, ann, ben, payload, expenseId, groupId: group.id };
}

async function expectRefused(tab: Awaited<ReturnType<typeof seedTab>>) {
  const { token, payload, expenseId, groupId, ann } = tab;
  const refused = { ok: false, code: "not_on_tab" };
  const changed = { ...payload, totalCents: 9999 };
  expect(await actions.saveExpenseAction(token, changed)).toEqual(refused);
  expect(await actions.updateExpenseAction(token, expenseId, changed)).toEqual(refused);
  expect(await actions.createGroupAction(token, "Mine", [ann])).toEqual(refused);
  expect(await actions.updateGroupAction(token, groupId, "Mine", [ann])).toEqual(refused);
  expect(await actions.deleteGroupAction(token, groupId)).toEqual(refused);

  const form = new FormData();
  form.set("token", token);
  form.set("expenseId", String(expenseId));
  await expect(actions.deleteExpenseAction(form)).rejects.toThrow("deleteError=not_on_tab");

  // Adding themselves would otherwise get around all of the above.
  const add = new FormData();
  add.set("token", token);
  add.set("entries", JSON.stringify([{ mode: "account", userId: session.userId }]));
  await expect(actions.addParticipantsAction(add)).rejects.toThrow("addError=not_on_tab");

  const expenses = await queries.getExpenses(tab.eventId);
  expect(expenses.map((r) => r.expense.totalCents)).toEqual([1000]);
  expect((await queries.getGroupsForEvent(tab.eventId)).map((g) => g.name)).toEqual(["Pair"]);
  expect((await queries.getEventByToken(token))!.participants).toHaveLength(2);
}

async function claim(token: string, participantId: number) {
  const form = new FormData();
  form.set("token", token);
  form.set("participantId", String(participantId));
  session.userId = strangerId;
  await actions.requestClaimAction(form);
}

async function decide(eventId: number, token: string, decision: "approve" | "deny") {
  const [pending] = await queries.getPendingClaims(eventId);
  const form = new FormData();
  form.set("token", token);
  form.set("claimId", String(pending.id));
  form.set("decision", decision);
  session.userId = ownerId;
  await actions.decideClaimAction(form);
  session.userId = strangerId;
}

describe.skipIf(!hasDb)("writes need to be on the tab", () => {
  it("refuses a signed-in link holder who isn't on the tab", async () => {
    const tab = await seedTab();
    session.userId = strangerId;
    await expectRefused(tab);
  });

  it("refuses someone whose claim is pending, then allows them once approved", async () => {
    const tab = await seedTab();
    await claim(tab.token, tab.ben);
    await expectRefused(tab);

    await decide(tab.eventId, tab.token, "approve");
    expect(await actions.saveExpenseAction(tab.token, tab.payload)).toEqual({ ok: true });
    expect(await queries.getExpenses(tab.eventId)).toHaveLength(2);
  });

  it("refuses someone whose claim was denied", async () => {
    const tab = await seedTab();
    await claim(tab.token, tab.ben);
    await decide(tab.eventId, tab.token, "deny");
    await expectRefused(tab);
  });
});
