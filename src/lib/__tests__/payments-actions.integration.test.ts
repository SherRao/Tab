import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import { eq } from "drizzle-orm";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirectMock(url) }));

let currentUser: { id: number; email: string; username: string; displayName: string } | null = null;
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    requireSession: async (nextPath?: string) => {
      if (!currentUser) throw new Error(`NEXT_REDIRECT:${nextPath ?? "/signin"}`);
      return { ...currentUser };
    },
    getSessionUser: async () => (currentUser ? { ...currentUser } : null),
  };
});

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let actions: typeof import("@/lib/actions");
let queries: typeof import("@/lib/queries");

async function seedUser(email: string, username: string) {
  const [row] = await dbModule.db
    .insert(schema.users)
    .values({ email, username, displayName: username })
    .returning();
  return row;
}

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  actions = await import("@/lib/actions");
  queries = await import("@/lib/queries");
});

async function setupEvent() {
  const owner = await seedUser(`o-${Date.now()}@t.dev`, `o${Date.now()}`);
  const friend = await seedUser(`f-${Date.now()}@t.dev`, `f${Date.now()}`);

  const [event] = await dbModule.db
    .insert(schema.events)
    .values({
      name: "Trip",
      shareToken: `tok-${Date.now()}-${Math.random()}`,
      ownerId: owner.id,
    })
    .returning();
  const [ownerP] = await dbModule.db
    .insert(schema.participants)
    .values({ eventId: event.id, name: "Owner", userId: owner.id })
    .returning();
  const [friendP] = await dbModule.db
    .insert(schema.participants)
    .values({ eventId: event.id, name: "Friend", userId: friend.id })
    .returning();
  const [guestP] = await dbModule.db
    .insert(schema.participants)
    .values({ eventId: event.id, name: "Guest" })
    .returning();
  return { event, owner, friend, ownerP, friendP, guestP };
}

describe.skipIf(!hasDb)("createPaymentAction", () => {
  it("rejects an unclaimed viewer", async () => {
    const { event, friendP } = await setupEvent();
    currentUser = null;
    await expect(
      actions.createPaymentAction(event.shareToken, {
        toParticipantId: friendP.id,
        amountCents: 1000,
      }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
  });

  it("rejects a signed-in user with no linked participant on this event", async () => {
    const { event, friendP } = await setupEvent();
    const stranger = await seedUser(`x-${Date.now()}@t.dev`, `x${Date.now()}`);
    currentUser = {
      id: stranger.id,
      email: stranger.email,
      username: stranger.username,
      displayName: stranger.displayName,
    };
    await expect(
      actions.createPaymentAction(event.shareToken, {
        toParticipantId: friendP.id,
        amountCents: 1000,
      }),
    ).resolves.toEqual({ ok: false, code: "payment_needs_claim" });
  });

  it("inserts a payment for a claimed payer and derives 'from' from the session", async () => {
    const { event, owner, ownerP, friendP } = await setupEvent();
    currentUser = {
      id: owner.id,
      email: owner.email,
      username: owner.username,
      displayName: owner.displayName,
    };
    await actions.createPaymentAction(event.shareToken, {
      toParticipantId: friendP.id,
      amountCents: 2500,
      note: " cash ",
    });
    const rows = await queries.getPaymentsForEvent(event.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      fromParticipantId: ownerP.id,
      toParticipantId: friendP.id,
      amountCents: 2500,
      note: "cash",
    });
  });

  it("rejects to === from and non-participant recipients", async () => {
    const { event, owner, ownerP } = await setupEvent();
    currentUser = {
      id: owner.id,
      email: owner.email,
      username: owner.username,
      displayName: owner.displayName,
    };
    await expect(
      actions.createPaymentAction(event.shareToken, {
        toParticipantId: ownerP.id,
        amountCents: 100,
      }),
    ).rejects.toThrow(/yourself/);
    await expect(
      actions.createPaymentAction(event.shareToken, {
        toParticipantId: 99999,
        amountCents: 100,
      }),
    ).rejects.toThrow(/not a participant/);
  });

  it("rejects zero, negative, and out-of-range amounts", async () => {
    const { event, owner, friendP } = await setupEvent();
    currentUser = {
      id: owner.id,
      email: owner.email,
      username: owner.username,
      displayName: owner.displayName,
    };
    for (const amt of [0, -1, 1.5]) {
      await expect(
        actions.createPaymentAction(event.shareToken, {
          toParticipantId: friendP.id,
          amountCents: amt,
        }),
      ).rejects.toThrow(/Amount/);
    }
    await expect(
      actions.createPaymentAction(event.shareToken, {
        toParticipantId: friendP.id,
        amountCents: 100_000_001,
      }),
    ).resolves.toEqual({ ok: false, code: "payment_amount_out_of_range" });
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });
});

describe.skipIf(!hasDb)("updatePaymentAction / deletePaymentAction", () => {
  it("payer can edit and delete their own payment", async () => {
    const { event, owner, ownerP, friendP } = await setupEvent();
    currentUser = {
      id: owner.id,
      email: owner.email,
      username: owner.username,
      displayName: owner.displayName,
    };
    await actions.createPaymentAction(event.shareToken, {
      toParticipantId: friendP.id,
      amountCents: 3000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    await actions.updatePaymentAction(event.shareToken, row.id, {
      amountCents: 2000,
      note: "venmo",
    });
    const [after] = await dbModule.db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.id, row.id));
    expect(after.amountCents).toBe(2000);
    expect(after.note).toBe("venmo");
    expect(after.fromParticipantId).toBe(ownerP.id);

    await actions.deletePaymentAction(event.shareToken, row.id);
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });

  it("non-payer cannot edit or delete", async () => {
    const { event, owner, friend, friendP } = await setupEvent();
    currentUser = {
      id: owner.id,
      email: owner.email,
      username: owner.username,
      displayName: owner.displayName,
    };
    await actions.createPaymentAction(event.shareToken, {
      toParticipantId: friendP.id,
      amountCents: 3000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);

    currentUser = {
      id: friend.id,
      email: friend.email,
      username: friend.username,
      displayName: friend.displayName,
    };
    await expect(
      actions.updatePaymentAction(event.shareToken, row.id, { amountCents: 10 }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_edit" });
    await expect(actions.deletePaymentAction(event.shareToken, row.id)).resolves.toEqual({
      ok: false,
      code: "payment_cannot_delete",
    });
  });
});

function signInAs(user: { id: number; email: string; username: string; displayName: string }) {
  currentUser = {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
  };
}

async function netsFor(eventId: number, ids: number[]) {
  const { computeNetBalances } = await import("@/lib/ledger");
  const rows = await queries.getPaymentsForEvent(eventId);
  const nets = computeNetBalances(
    ids.map((id) => ({ id, name: String(id) })),
    [],
    () => [],
    rows,
  );
  return ids.map((id) => nets.get(id));
}

async function addThird(eventId: number) {
  const third = await seedUser(`c-${Date.now()}@t.dev`, `c${Date.now()}`);
  const [thirdP] = await dbModule.db
    .insert(schema.participants)
    .values({ eventId, name: "Third", userId: third.id })
    .returning();
  return { third, thirdP };
}

describe.skipIf(!hasDb)("owner-recorded payments", () => {
  it("owner records a payment received from a linked participant, with exact cents", async () => {
    const { event, owner, ownerP, friendP } = await setupEvent();
    signInAs(owner);
    await actions.createPaymentAction(event.shareToken, {
      fromParticipantId: friendP.id,
      toParticipantId: ownerP.id,
      amountCents: 1234,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    expect(row).toMatchObject({
      fromParticipantId: friendP.id,
      toParticipantId: ownerP.id,
      amountCents: 1234,
      recordedByUserId: owner.id,
      recordedByName: owner.displayName,
    });
    expect(await netsFor(event.id, [ownerP.id, friendP.id])).toEqual([-1234, 1234]);
  });

  it("owner records a payment from a guest to another participant", async () => {
    const { event, owner, friendP, guestP } = await setupEvent();
    signInAs(owner);
    await actions.createPaymentAction(event.shareToken, {
      fromParticipantId: guestP.id,
      toParticipantId: friendP.id,
      amountCents: 2000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    expect(row).toMatchObject({ fromParticipantId: guestP.id, recordedByUserId: owner.id });
    expect(await netsFor(event.id, [guestP.id, friendP.id])).toEqual([2000, -2000]);
  });

  it("payer-recorded rows store the payer as recorder", async () => {
    const { event, friend, ownerP } = await setupEvent();
    signInAs(friend);
    await actions.createPaymentAction(event.shareToken, {
      toParticipantId: ownerP.id,
      amountCents: 700,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    expect(row.recordedByUserId).toBe(friend.id);
  });

  it("rejects the owner recording between two other linked participants", async () => {
    const { event, owner, friendP } = await setupEvent();
    const { thirdP } = await addThird(event.id);
    signInAs(owner);
    await expect(
      actions.createPaymentAction(event.shareToken, {
        fromParticipantId: friendP.id,
        toParticipantId: thirdP.id,
        amountCents: 100,
      }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_record" });
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });

  it("rejects a non-owner recording for a guest", async () => {
    const { event, friend, ownerP, guestP } = await setupEvent();
    signInAs(friend);
    await expect(
      actions.createPaymentAction(event.shareToken, {
        fromParticipantId: guestP.id,
        toParticipantId: ownerP.id,
        amountCents: 100,
      }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_record" });
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });

  it("a recipient who isn't the owner records a payment they received, with exact cents", async () => {
    const { event, owner, friend, ownerP, friendP } = await setupEvent();
    signInAs(friend);
    await actions.createPaymentAction(event.shareToken, {
      fromParticipantId: ownerP.id,
      toParticipantId: friendP.id,
      amountCents: 1234,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    expect(row).toMatchObject({
      fromParticipantId: ownerP.id,
      toParticipantId: friendP.id,
      amountCents: 1234,
      recordedByUserId: friend.id,
    });
    expect(await netsFor(event.id, [ownerP.id, friendP.id])).toEqual([1234, -1234]);

    // The recorder may fix it; the payer may delete it; the owner as payer is not the recorder.
    await expect(
      actions.updatePaymentAction(event.shareToken, row.id, { amountCents: 1000 }),
    ).resolves.toEqual({ ok: true });
    signInAs(owner);
    await expect(actions.deletePaymentAction(event.shareToken, row.id)).resolves.toEqual({
      ok: true,
    });
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });

  it("rejects a non-recipient recording a payment between two other linked people", async () => {
    const { event, friend, ownerP } = await setupEvent();
    const { thirdP } = await addThird(event.id);
    signInAs(friend);
    await expect(
      actions.createPaymentAction(event.shareToken, {
        fromParticipantId: ownerP.id,
        toParticipantId: thirdP.id,
        amountCents: 100,
      }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_record" });
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });

  it("owner edits a payment they recorded for a guest from 2000 to 1500 cents", async () => {
    const { event, owner, friendP, guestP } = await setupEvent();
    signInAs(owner);
    await actions.createPaymentAction(event.shareToken, {
      fromParticipantId: guestP.id,
      toParticipantId: friendP.id,
      amountCents: 2000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    await actions.updatePaymentAction(event.shareToken, row.id, { amountCents: 1500 });
    expect(await netsFor(event.id, [guestP.id, friendP.id])).toEqual([1500, -1500]);
    await actions.deletePaymentAction(event.shareToken, row.id);
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([]);
  });

  it("rejects the owner editing or deleting a payer's own record", async () => {
    const { event, owner, friend, ownerP } = await setupEvent();
    signInAs(friend);
    await actions.createPaymentAction(event.shareToken, {
      toParticipantId: ownerP.id,
      amountCents: 3000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    signInAs(owner);
    await expect(
      actions.updatePaymentAction(event.shareToken, row.id, { amountCents: 10 }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_edit" });
    await expect(actions.deletePaymentAction(event.shareToken, row.id)).resolves.toEqual({
      ok: false,
      code: "payment_cannot_delete",
    });
  });

  it("rejects an owner edit that moves the payment outside the owner rules", async () => {
    const { event, owner, ownerP, friendP } = await setupEvent();
    const { thirdP } = await addThird(event.id);
    signInAs(owner);
    await actions.createPaymentAction(event.shareToken, {
      fromParticipantId: friendP.id,
      toParticipantId: ownerP.id,
      amountCents: 1000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);
    await expect(
      actions.updatePaymentAction(event.shareToken, row.id, { toParticipantId: thirdP.id }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_send" });
    expect(await queries.getPaymentsForEvent(event.id)).toEqual([row]);
  });

  it("a guest who claims their participant later can edit the owner-recorded row", async () => {
    const { event, owner, friendP, guestP } = await setupEvent();
    signInAs(owner);
    await actions.createPaymentAction(event.shareToken, {
      fromParticipantId: guestP.id,
      toParticipantId: friendP.id,
      amountCents: 2000,
    });
    const [row] = await queries.getPaymentsForEvent(event.id);

    const claimer = await seedUser(`g-${Date.now()}@t.dev`, `g${Date.now()}`);
    await dbModule.db
      .update(schema.participants)
      .set({ userId: claimer.id })
      .where(eq(schema.participants.id, guestP.id));

    signInAs(claimer);
    await actions.updatePaymentAction(event.shareToken, row.id, { amountCents: 1999 });
    expect(await netsFor(event.id, [guestP.id, friendP.id])).toEqual([1999, -1999]);

    signInAs(owner);
    await expect(
      actions.updatePaymentAction(event.shareToken, row.id, { amountCents: 5 }),
    ).resolves.toEqual({ ok: false, code: "payment_cannot_edit" });
  });
});
