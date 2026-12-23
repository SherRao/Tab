import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let sessionUserId: number;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const user = () => ({ id: sessionUserId, displayName: "Test" });
  return { ...actual, requireSession: async () => user(), getSessionUser: async () => user() };
});

describe.skipIf(!hasDb)("tab draft", () => {
  let actions: typeof import("@/lib/actions");
  let queries: typeof import("@/lib/queries");
  let db: (typeof import("@/db"))["db"];
  let schema: typeof import("@/db/schema");
  let ownerId: number;
  let debtorId: number;
  let seq = 0;

  beforeAll(async () => {
    const dbModule = await import("@/db");
    await dbModule.runMigrations();
    db = dbModule.db;
    actions = await import("@/lib/actions");
    queries = await import("@/lib/queries");
    schema = await import("@/db/schema");
    const suffix = Date.now();
    const rows = await db
      .insert(schema.users)
      .values(
        ["owner", "debtor"].map((who) => ({
          email: `draft-${who}-${suffix}@test.dev`,
          username: `draft_${who}_${suffix}`,
          displayName: who,
        })),
      )
      .returning();
    [ownerId, debtorId] = rows.map((r) => r.id);
  });

  /** A tab where the owner paid 3000 and the debtor owes all of it. */
  async function seed() {
    const token = `draft-${Date.now()}-${seq++}`;
    const [event] = await db
      .insert(schema.events)
      .values({ name: "Banff", shareToken: token, ownerId })
      .returning();
    const [a, b] = await db
      .insert(schema.participants)
      .values([
        { eventId: event.id, name: "Owner", userId: ownerId },
        { eventId: event.id, name: "Debtor", userId: debtorId },
      ])
      .returning();
    const [expense] = await db
      .insert(schema.expenses)
      .values({ eventId: event.id, payerId: a.id, totalCents: 3000, splitMode: "even" })
      .returning();
    await db.insert(schema.expenseShares).values({
      expenseId: expense.id,
      participantId: b.id,
      weightType: "equal",
      weightValue: 1,
    });
    return { token, a: a.id, b: b.id };
  }

  async function setDraft(token: string, draft: boolean, as = ownerId) {
    sessionUserId = as;
    const form = new FormData();
    form.set("token", token);
    form.set("draft", String(draft));
    await actions.setDraftAction(form);
  }

  const isDraft = async (token: string) => (await queries.getEventByToken(token))!.event.draft;

  it("is off for a new tab, and only the owner changes it", async () => {
    const { token } = await seed();
    expect(await isDraft(token)).toBe(false);
    await expect(setDraft(token, true, debtorId)).rejects.toThrow("only_owner");
    expect(await isDraft(token)).toBe(false);
    await setDraft(token, true);
    await setDraft(token, true);
    expect(await isDraft(token)).toBe(true);
    await setDraft(token, false);
    expect(await isDraft(token)).toBe(false);
  });

  const readyRows = async (token: string) => {
    const eventId = (await queries.getEventByToken(token))!.event.id;
    const rows = await db.select().from(schema.notifications);
    return rows.filter((n) => n.eventId === eventId && n.type === "tab_ready");
  };

  it("tells the debtor on ready, retires it on draft, and tells them again", async () => {
    const { token } = await seed();
    await setDraft(token, true);
    await setDraft(token, false);
    await setDraft(token, false);
    expect((await readyRows(token)).map((n) => [n.userId, n.readAt])).toEqual([[debtorId, null]]);
    await setDraft(token, true);
    expect((await readyRows(token))[0].readAt).not.toBeNull();
    await setDraft(token, false);
    const rows = await readyRows(token);
    expect(rows).toHaveLength(2);
    expect(rows.filter((n) => n.readAt == null)).toHaveLength(1);
  });

  it("with direct payments, tells someone at zero who still pays and is paid", async () => {
    const { token, a } = await seed();
    const eventId = (await queries.getEventByToken(token))!.event.id;
    await db
      .update(schema.events)
      .set({ simplifyDebts: false })
      .where(eq(schema.events.id, eventId));
    // The owner is owed 3000 by the debtor and owes a guest 3000: net zero, two transfers.
    const [guest] = await db
      .insert(schema.participants)
      .values({ eventId, name: "Guest" })
      .returning();
    const [expense] = await db
      .insert(schema.expenses)
      .values({ eventId, payerId: guest.id, totalCents: 3000, splitMode: "even" })
      .returning();
    await db.insert(schema.expenseShares).values({
      expenseId: expense.id,
      participantId: a,
      weightType: "equal",
      weightValue: 1,
    });
    // Swap which of the two accounts owns the tab, so the net-zero one is a recipient.
    await db.update(schema.events).set({ ownerId: debtorId }).where(eq(schema.events.id, eventId));
    await setDraft(token, true, debtorId);
    await setDraft(token, false, debtorId);
    expect((await readyRows(token)).map((n) => n.userId)).toEqual([ownerId]);
  });

  it("refuses new payments from anyone on a draft, but not edits or deletes", async () => {
    const { token, a, b } = await seed();
    const pay = (as: number) => {
      sessionUserId = as;
      return actions.createPaymentAction(token, {
        fromParticipantId: b,
        toParticipantId: a,
        amountCents: 1000,
      });
    };
    expect(await pay(debtorId)).toEqual({ ok: true });
    await setDraft(token, true);
    for (const as of [debtorId, ownerId]) {
      expect(await pay(as)).toMatchObject({ ok: false, code: "payment_tab_draft" });
    }

    const eventId = (await queries.getEventByToken(token))!.event.id;
    const amounts = async () =>
      (await queries.getPaymentsForEvent(eventId)).map((p) => p.amountCents);
    expect(await amounts()).toEqual([1000]);
    const [{ id }] = await queries.getPaymentsForEvent(eventId);
    sessionUserId = debtorId;
    expect(await actions.updatePaymentAction(token, id, { amountCents: 1234 })).toEqual({
      ok: true,
    });
    expect(await amounts()).toEqual([1234]);
    expect(await actions.deletePaymentAction(token, id)).toEqual({ ok: true });
    expect(await amounts()).toEqual([]);
  });
});
