import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));

let queries: typeof import("@/lib/queries");
let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  queries = await import("@/lib/queries");
  schema = await import("@/db/schema");
});

describe.skipIf(!hasDb)("getPaymentsForEvent", () => {
  it("returns rows for the event ordered by createdAt desc", async () => {
    const [event] = await dbModule.db
      .insert(schema.events)
      .values({ name: "Trip", shareToken: `t-${Date.now()}` })
      .returning();
    const [a] = await dbModule.db
      .insert(schema.participants)
      .values({ eventId: event.id, name: "A" })
      .returning();
    const [b] = await dbModule.db
      .insert(schema.participants)
      .values({ eventId: event.id, name: "B" })
      .returning();

    const now = Date.now();
    await dbModule.db.insert(schema.payments).values({
      eventId: event.id,
      fromParticipantId: b.id,
      toParticipantId: a.id,
      amountCents: 1000,
      note: "cash",
      createdAt: new Date(now - 2000),
    });
    await dbModule.db.insert(schema.payments).values({
      eventId: event.id,
      fromParticipantId: b.id,
      toParticipantId: a.id,
      amountCents: 2500,
      note: null,
      createdAt: new Date(now),
    });

    const rows = await queries.getPaymentsForEvent(event.id);
    expect(rows.map((r) => r.amountCents)).toEqual([2500, 1000]);
  });

  it("returns the recorder's display name, or null for legacy rows", async () => {
    const [user] = await dbModule.db
      .insert(schema.users)
      .values({ email: `r-${Date.now()}@t.dev`, username: `r${Date.now()}`, displayName: "Robin" })
      .returning();
    const [event] = await dbModule.db
      .insert(schema.events)
      .values({ name: "Trip", shareToken: `r-${Date.now()}` })
      .returning();
    const [a, b] = await dbModule.db
      .insert(schema.participants)
      .values([
        { eventId: event.id, name: "A" },
        { eventId: event.id, name: "B" },
      ])
      .returning();
    const now = Date.now();
    await dbModule.db.insert(schema.payments).values([
      {
        eventId: event.id,
        fromParticipantId: b.id,
        toParticipantId: a.id,
        amountCents: 1234,
        recordedByUserId: user.id,
        createdAt: new Date(now),
      },
      {
        eventId: event.id,
        fromParticipantId: b.id,
        toParticipantId: a.id,
        amountCents: 500,
        createdAt: new Date(now - 1000),
      },
    ]);

    const rows = await queries.getPaymentsForEvent(event.id);
    expect(rows.map((r) => [r.amountCents, r.recordedByUserId, r.recordedByName])).toEqual([
      [1234, user.id, "Robin"],
      [500, null, null],
    ]);
  });

  it("returns empty for an event with no payments", async () => {
    const [event] = await dbModule.db
      .insert(schema.events)
      .values({ name: "Empty", shareToken: `e-${Date.now()}` })
      .returning();
    const rows = await queries.getPaymentsForEvent(event.id);
    expect(rows).toEqual([]);
  });
});
