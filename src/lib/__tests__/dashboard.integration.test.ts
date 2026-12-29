import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let ledger: typeof import("@/lib/ledger");
let ledgerInput: typeof import("@/lib/ledger-input");
let dashboard: typeof import("@/lib/dashboard");

const tag = `dash${Date.now()}`;

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  ledger = await import("@/lib/ledger");
  ledgerInput = await import("@/lib/ledger-input");
  dashboard = await import("@/lib/dashboard");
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
    .values({ name, shareToken: `${tag}-${name}`, ownerId })
    .returning();
  return row;
}

async function seedParticipant(values: Omit<typeof schema.participants.$inferInsert, "id">) {
  const [row] = await dbModule.db.insert(schema.participants).values(values).returning();
  return row;
}

/** The viewer's net and consumption as the event page computes them. */
async function eventPageFigures(token: string, userId: number) {
  const { event, participants } = (await queries.getEventByToken(token))!;
  const [rows, groups, payments] = await Promise.all([
    queries.getExpenses(event.id),
    queries.getGroupsForEvent(event.id),
    queries.getPaymentsForEvent(event.id),
  ]);
  const input = [
    participants,
    ledgerInput.toLedgerExpenses(rows),
    ledgerInput.groupMemberLookupFor(groups),
  ] as const;
  const me = participants.find((p) => p.userId === userId)!;
  return {
    net: ledger.computeNetBalances(...input, payments).get(me.id),
    spent: ledger.computeConsumption(...input).consumedCents.get(me.id),
  };
}

describe.skipIf(!hasDb)("getDashboardTabs", () => {
  it("leaves out tabs the account owns but isn't on, was invited to, or has claimed", async () => {
    const viewer = await seedUser("scopeviewer");
    const other = await seedUser("scopeother");
    const on = await seedEvent("on", other.id);
    await seedParticipant({ eventId: on.id, name: "Viewer", userId: viewer.id });

    const owned = await seedEvent("owned", viewer.id);
    await seedParticipant({ eventId: owned.id, name: "Guest" });
    const invited = await seedEvent("invited", other.id);
    await seedParticipant({
      eventId: invited.id,
      name: "Viewer",
      invitedUserId: viewer.id,
      email: viewer.email,
      invitedAt: new Date(),
    });
    const claimed = await seedEvent("claimed", other.id);
    const guest = await seedParticipant({ eventId: claimed.id, name: "Viewer" });
    await dbModule.db
      .insert(schema.participantClaims)
      .values({ participantId: guest.id, requesterUserId: viewer.id });

    expect((await queries.getDashboardTabs(viewer.id)).map((tab) => tab.name)).toEqual(["on"]);
    const nobody = await seedUser("scopenobody");
    expect(await queries.getDashboardTabs(nobody.id)).toEqual([]);
  });

  it("matches the event page to the cent, with a guest and an invitee", async () => {
    const { db } = dbModule;
    const viewer = await seedUser("viewer");
    const friend = await seedUser("friend");
    const trip = await seedEvent("trip", viewer.id);
    const guest = await seedParticipant({ eventId: trip.id, name: "Guest" });
    const invitee = await seedParticipant({
      eventId: trip.id,
      name: "Invitee",
      invitedUserId: friend.id,
      invitedAt: new Date(),
    });
    const me = await seedParticipant({ eventId: trip.id, name: "Me", userId: viewer.id });
    // Rewriting the first two rows stores them after the viewer's, so a read
    // without an order would hand the viewer the spare cent.
    for (const { id, name } of [guest, invitee]) {
      await db.update(schema.participants).set({ name }).where(eq(schema.participants.id, id));
    }

    // 1000 three ways: 334 / 333 / 333, the spare cent to the guest, added first.
    await db
      .insert(schema.expenses)
      .values({ eventId: trip.id, payerId: guest.id, totalCents: 1000, splitMode: "even" });
    await db.insert(schema.payments).values({
      eventId: trip.id,
      fromParticipantId: me.id,
      toParticipantId: invitee.id,
      amountCents: 100,
    });

    const { net, sections } = dashboard.buildDashboard({
      tabs: await queries.getDashboardTabs(viewer.id),
      viewerUserId: viewer.id,
      defaultCurrency: "CAD",
      filter: { kind: "all" },
    });
    const page = await eventPageFigures(trip.shareToken, viewer.id);
    expect(page).toEqual({ net: -233, spent: 333 });
    expect(net).toEqual([{ currency: "CAD", owedToViewerCents: 0, viewerOwesCents: 233 }]);
    expect(sections!.spending[0].tabs.map((tab) => tab.cents)).toEqual([333]);
    // The invitee is shown by their name on the tab, never as the invited account.
    expect(sections!.people[0].rows[0].person).toEqual({
      name: "Invitee",
      avatar: { kind: "initial", letter: "I" },
      username: null,
      tabName: "trip",
    });
  });
});
