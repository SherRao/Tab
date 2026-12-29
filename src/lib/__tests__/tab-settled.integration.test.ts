import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { computeNetBalances } from "@/lib/ledger";
import { groupMemberLookupFor, toLedgerExpenses } from "@/lib/ledger-input";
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
let db: (typeof import("@/db"))["db"];
let schema: typeof import("@/db/schema");
let ownerId: number;
let friendId: number;
let strangerId: number;

beforeAll(async () => {
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  schema = await import("@/db/schema");
  const rows = await db
    .insert(schema.users)
    .values(
      ["owner", "friend", "stranger"].map((who) => ({
        email: `settled-${who}@test.dev`,
        username: `settled_${who}`,
        displayName: who,
      })),
    )
    .returning();
  [ownerId, friendId, strangerId] = rows.map((r) => r.id);
});

/** A 1000-cent receipt the owner paid, split evenly with a friend and the guest Cy. */
async function seedTab() {
  session.userId = ownerId;
  const { event, participants } = await queries.createEventRecord(
    "Cabin",
    ["Owner", "Friend", "Cy"],
    ownerId,
  );
  const token = event.shareToken;
  const [a, b, c] = participants.map((p) => p.id);
  for (const [id, userId] of [
    [a, ownerId],
    [b, friendId],
  ]) {
    await db.update(schema.participants).set({ userId }).where(eq(schema.participants.id, id));
  }
  const payload = {
    payerId: a,
    description: "Dinner",
    taxCents: 0,
    tipCents: 0,
    totalCents: 1000,
    splitMode: "even" as const,
    items: [],
    shares: [],
  };
  expect(await actions.saveExpenseAction(token, payload)).toEqual({ ok: true });
  const [{ expense }] = await queries.getExpenses(event.id);
  return { eventId: event.id, token, a, b, c, payload, expenseId: expense.id };
}

function formOf(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

/** Sends the settle or reopen form; it always ends in a redirect, which is returned. */
async function setSettled(token: string, settled: boolean, as = ownerId): Promise<string> {
  session.userId = as;
  try {
    await actions.setSettledAction(formOf({ token, settled: String(settled) }));
  } catch (e) {
    return (e as Error).message;
  } finally {
    session.userId = ownerId;
  }
  throw new Error("expected a redirect");
}

const eventOf = async (token: string) => (await queries.getEventByToken(token))!.event;

async function netsOf(token: string) {
  const { event, participants } = (await queries.getEventByToken(token))!;
  const nets = computeNetBalances(
    participants,
    toLedgerExpenses(await queries.getExpenses(event.id)),
    groupMemberLookupFor(await queries.getGroupsForEvent(event.id)),
    await queries.getPaymentsForEvent(event.id),
  );
  return participants.map((p) => nets.get(p.id));
}

const saveSettings = (token: string, fields: Record<string, string> = {}) =>
  actions.updateEventSettingsAction(
    formOf({ token, name: "Cabin", currency: "CAD", simplifyDebts: "on", ...fields }),
  );

describe.skipIf(!hasDb)("setSettledAction", () => {
  it("lets only the owner settle and reopen, and takes a repeat as done", async () => {
    const { token } = await seedTab();
    const refused = `redirect:/e/${token}?settingsError=only_owner_can_change_settings`;
    expect(await setSettled(token, true, friendId)).toBe(refused);
    expect((await eventOf(token)).settled).toBe(false);

    expect(await setSettled(token, true)).toBe(`redirect:/e/${token}`);
    expect(await setSettled(token, true)).toBe(`redirect:/e/${token}`);
    expect((await eventOf(token)).settled).toBe(true);

    expect(await setSettled(token, false, friendId)).toBe(refused);
    expect((await eventOf(token)).settled).toBe(true);
    await setSettled(token, false);
    expect((await eventOf(token)).settled).toBe(false);
  });

  it("leaves unpaid balances as they are", async () => {
    const { token } = await seedTab();
    await setSettled(token, true);
    expect(await netsOf(token)).toEqual([666, -333, -333]);
  });

  it("ends draft, stays out of draft, and reopens ready", async () => {
    const { token } = await seedTab();
    const draft = (on: boolean) =>
      actions.setDraftAction(formOf({ token, draft: on ? "true" : "false" }));
    await draft(true);
    await setSettled(token, true);
    expect(await eventOf(token)).toMatchObject({ settled: true, draft: false });
    await draft(true);
    expect(await eventOf(token)).toMatchObject({ settled: true, draft: false });
    await setSettled(token, false);
    expect(await eventOf(token)).toMatchObject({ settled: false, draft: false });
  });

  it("marks the tab's ready notifications read", async () => {
    const { token, eventId } = await seedTab();
    await actions.setDraftAction(formOf({ token, draft: "true" }));
    await actions.setDraftAction(formOf({ token, draft: "false" }));
    const ready = () =>
      db
        .select({ userId: schema.notifications.userId, readAt: schema.notifications.readAt })
        .from(schema.notifications)
        .where(
          and(
            eq(schema.notifications.eventId, eventId),
            eq(schema.notifications.type, "tab_ready"),
          ),
        );
    expect(await ready()).toEqual([{ userId: friendId, readAt: null }]);
    await setSettled(token, true);
    expect((await ready())[0].readAt).not.toBeNull();
  });
});

describe.skipIf(!hasDb)("the settled lock", () => {
  it("refuses every write that moves money, and allows them again once reopened", async () => {
    const tab = await seedTab();
    const { token, eventId, a, b, c, payload, expenseId } = tab;
    const group = await actions.createGroupAction(token, "Pair", [a, b]);
    if (!group.ok) throw new Error(group.code);
    expect(
      await actions.createPaymentAction(token, {
        fromParticipantId: c,
        toParticipantId: a,
        amountCents: 100,
      }),
    ).toEqual({ ok: true });
    const paymentId = (await queries.getPaymentsForEvent(eventId))[0].id;
    const before = await queries.getTabSnapshot(token);

    const changed = { ...payload, totalCents: 9999 };
    const resultWrites = () => ({
      save: actions.saveExpenseAction(token, changed),
      update: actions.updateExpenseAction(token, expenseId, changed),
      scan: actions.scanReceiptAction(token, new FormData()),
      createGroup: actions.createGroupAction(token, "Mine", [a]),
      updateGroup: actions.updateGroupAction(token, group.id, "Mine", [a]),
      createPayment: actions.createPaymentAction(token, {
        fromParticipantId: a,
        toParticipantId: b,
        amountCents: 50,
      }),
      updatePayment: actions.updatePaymentAction(token, paymentId, { amountCents: 50 }),
    });
    const addPerson = () =>
      actions.addParticipantsAction(
        formOf({ token, entries: JSON.stringify([{ mode: "guest", name: "Di" }]) }),
      );
    const deleteExpense = () =>
      actions.deleteExpenseAction(formOf({ token, expenseId: String(expenseId) }));

    await setSettled(token, true);
    for (const [name, result] of Object.entries(resultWrites())) {
      expect(await result, name).toEqual({ ok: false, code: "tab_settled" });
    }
    const refused = { ok: false, code: "tab_settled" };
    expect(await actions.deleteGroupAction(token, group.id)).toEqual(refused);
    expect(await actions.deletePaymentAction(token, paymentId)).toEqual(refused);
    await expect(addPerson()).rejects.toThrow(`redirect:/e/${token}?addError=tab_settled`);
    await expect(deleteExpense()).rejects.toThrow(`redirect:/e/${token}?deleteError=tab_settled`);

    const after = await queries.getTabSnapshot(token);
    expect({ ...after, event: null }).toEqual({ ...before, event: null });

    await setSettled(token, false);
    const { scan, ...writes } = resultWrites();
    // Past the lock, and stopped only because scanning isn't set up here.
    expect(await scan).toEqual({ ok: false, code: "scan_unavailable" });
    for (const [name, result] of Object.entries(writes)) {
      expect(await result, name).toMatchObject({ ok: true });
    }
    expect(await actions.deleteGroupAction(token, group.id)).toEqual({ ok: true });
    expect(await actions.deletePaymentAction(token, paymentId)).toEqual({ ok: true });
    await addPerson();
    await deleteExpense();
    const { participants } = (await queries.getEventByToken(token))!;
    expect(participants.map((p) => p.name)).toContain("Di");
  });

  it("still says who may write before saying the tab is settled", async () => {
    const { token, payload } = await seedTab();
    await setSettled(token, true);
    session.userId = strangerId;
    expect(await actions.saveExpenseAction(token, payload)).toEqual({
      ok: false,
      code: "not_on_tab",
    });
  });

  it("saves the other settings but not a new currency", async () => {
    const { token } = await seedTab();
    await setSettled(token, true);
    await expect(saveSettings(token, { name: "Chalet", currency: "EUR" })).rejects.toThrow(
      `redirect:/e/${token}/settings?error=currency_settled`,
    );
    expect(await eventOf(token)).toMatchObject({ name: "Cabin", currency: "CAD", settled: true });
    await expect(saveSettings(token, { name: "Chalet" })).rejects.toThrow(`redirect:/e/${token}`);
    expect(await eventOf(token)).toMatchObject({ name: "Chalet", currency: "CAD", settled: true });
  });

  it("still links an approved claim, changing no balance", async () => {
    const { token, eventId, c } = await seedTab();
    await setSettled(token, true);
    session.userId = strangerId;
    await actions.requestClaimAction(formOf({ token, participantId: String(c) }));
    session.userId = ownerId;
    const [claim] = await queries.getPendingClaims(eventId);
    await actions.decideClaimAction(
      formOf({ token, claimId: String(claim.id), decision: "approve" }),
    );
    const { participants } = (await queries.getEventByToken(token))!;
    expect(participants.find((p) => p.id === c)!.userId).toBe(strangerId);
    expect(await netsOf(token)).toEqual([666, -333, -333]);
  });
});
