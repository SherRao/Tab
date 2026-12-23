import { beforeAll, describe, expect, it } from "vitest";
import { hasDb } from "./test-db";

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let ledger: typeof import("@/lib/ledger");
let ledgerInput: typeof import("@/lib/ledger-input");

const tag = `tabsum${Date.now()}`;

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  ledger = await import("@/lib/ledger");
  ledgerInput = await import("@/lib/ledger-input");
});

async function seedUser(name: string) {
  const [row] = await dbModule.db
    .insert(schema.users)
    .values({ email: `${tag}-${name}@t.dev`, username: `${tag}${name}`, displayName: name })
    .returning();
  return row;
}

async function seedEvent(name: string, ownerId: number) {
  const [row] = await dbModule.db
    .insert(schema.events)
    .values({ name, shareToken: `${tag}-${name}-${Math.random()}`, ownerId })
    .returning();
  return row;
}

async function seedParticipant(eventId: number, name: string, userId: number | null = null) {
  const [row] = await dbModule.db
    .insert(schema.participants)
    .values({ eventId, name, userId })
    .returning();
  return row;
}

/** The event page's computation of a viewer's net, for cross-checking. */
async function eventPageNet(token: string, userId: number) {
  const detail = (await queries.getEventByToken(token))!;
  const [rows, groups, payments] = await Promise.all([
    queries.getExpenses(detail.event.id),
    queries.getGroupsForEvent(detail.event.id),
    queries.getPaymentsForEvent(detail.event.id),
  ]);
  const nets = ledger.computeNetBalances(
    detail.participants,
    ledgerInput.toLedgerExpenses(rows),
    ledgerInput.groupMemberLookupFor(groups),
    payments,
  );
  const me = detail.participants.find((p) => p.userId === userId)!;
  return nets.get(me.id);
}

describe.skipIf(!hasDb)("getTabSummaries", () => {
  it("returns each tab's total and the viewer's balance in exact cents", async () => {
    const viewer = await seedUser("viewer");
    const friend = await seedUser("friend");
    const { db } = dbModule;

    // Tab A: viewer owns it and is on it, with a friend and a guest.
    const trip = await seedEvent("Trip", viewer.id);
    const v = await seedParticipant(trip.id, "Viewer", viewer.id);
    const f = await seedParticipant(trip.id, "Friend", friend.id);
    const g = await seedParticipant(trip.id, "Guest");

    // Receipt 1: viewer paid 1000, split evenly three ways: 334 / 333 / 333.
    const [dinner] = await db
      .insert(schema.expenses)
      .values({ eventId: trip.id, payerId: v.id, totalCents: 1000, splitMode: "even" })
      .returning();
    await db.insert(schema.expenseShares).values(
      [v, f, g].map((p) => ({
        expenseId: dinner.id,
        participantId: p.id,
        weightType: "equal" as const,
        weightValue: 1,
      })),
    );

    // Receipt 2: friend paid 1351, itemized. Pizza 1001 to the group {viewer,
    // friend} is 500 / 501, since the viewer took receipt 1's spare cent; soda
    // 250 to the guest; tax 100 by subtotal (500, 501, 250) is 40 / 40 / 20.
    const [pair] = await db
      .insert(schema.groups)
      .values({ eventId: trip.id, name: "Pair" })
      .returning();
    await db.insert(schema.participantGroup).values([
      { groupId: pair.id, participantId: f.id },
      { groupId: pair.id, participantId: v.id },
    ]);
    const [lunch] = await db
      .insert(schema.expenses)
      .values({
        eventId: trip.id,
        payerId: f.id,
        taxCents: 100,
        totalCents: 1351,
        splitMode: "itemized",
      })
      .returning();
    const [pizza, soda] = await db
      .insert(schema.lineItems)
      .values([
        { expenseId: lunch.id, name: "Pizza", amountCents: 1001 },
        { expenseId: lunch.id, name: "Soda", amountCents: 250 },
      ])
      .returning();
    await db.insert(schema.expenseShares).values([
      {
        expenseId: lunch.id,
        groupId: pair.id,
        lineItemId: pizza.id,
        weightType: "equal",
        weightValue: 1,
      },
      {
        expenseId: lunch.id,
        participantId: g.id,
        lineItemId: soda.id,
        weightType: "equal",
        weightValue: 1,
      },
    ]);

    // The guest paid the viewer 200.
    await db.insert(schema.payments).values({
      eventId: trip.id,
      fromParticipantId: g.id,
      toParticipantId: v.id,
      amountCents: 200,
    });

    // Tab B: viewer owns it but isn't on it.
    const party = await seedEvent("Party", viewer.id);
    const x = await seedParticipant(party.id, "X");
    await seedParticipant(party.id, "Y");
    await db
      .insert(schema.expenses)
      .values({ eventId: party.id, payerId: x.id, totalCents: 999, splitMode: "even" });

    // Tab C: friend owns it, viewer is on it, no receipts yet.
    const picnic = await seedEvent("Picnic", friend.id);
    await seedParticipant(picnic.id, "Friend", friend.id);
    await seedParticipant(picnic.id, "Viewer", viewer.id);

    const summaries = await queries.getTabSummaries([trip.id, party.id, picnic.id], viewer.id);

    // Viewer: paid 1000, had 334 + 500 + 40 = 874, received 200 → owes 74.
    expect(summaries.get(trip.id)).toEqual({ totalCents: 2351, viewerNetCents: -74 });
    expect(summaries.get(party.id)).toEqual({ totalCents: 999, viewerNetCents: null });
    expect(summaries.get(picnic.id)).toEqual({ totalCents: 0, viewerNetCents: 0 });

    // Friend: paid 1351, had 333 + 501 + 40 = 874 → gets back 477.
    const friendView = await queries.getTabSummaries([trip.id], friend.id);
    expect(friendView.get(trip.id)).toEqual({ totalCents: 2351, viewerNetCents: 477 });

    // Same numbers as the event page computes from its own queries.
    expect(await eventPageNet(trip.shareToken, viewer.id)).toBe(-74);
    expect(await eventPageNet(trip.shareToken, friend.id)).toBe(477);
  });

  it("returns an empty map for no tabs", async () => {
    const summaries = await queries.getTabSummaries([], 1);
    expect(summaries.size).toBe(0);
  });
});
