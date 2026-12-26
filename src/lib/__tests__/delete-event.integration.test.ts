import { beforeAll, describe, expect, it, vi } from "vitest";
import { hasDb } from "./test-db";
import { eq, inArray } from "drizzle-orm";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const redirectCalls: string[] = [];
const redirectError = vi.fn((url: string) => {
  redirectCalls.push(url);
  throw new Error(`NEXT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirectError(url) }));

let queries: typeof import("@/lib/queries");
let actions: typeof import("@/lib/actions");
let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let ownerId: number;
let strangerId: number;
let sessionUserId: number;

// Session identity resolves lazily so tests can switch between owner and stranger.
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  const userFor = (id: number) => ({
    id,
    email: `user${id}@test.dev`,
    username: `user${id}`,
    displayName: `User ${id}`,
  });
  return {
    ...actual,
    requireSession: async () => userFor(sessionUserId),
    getSessionUser: async () => userFor(sessionUserId),
  };
});

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  queries = await import("@/lib/queries");
  actions = await import("@/lib/actions");
  schema = await import("@/db/schema");

  const [owner] = await dbModule.db
    .insert(schema.users)
    .values({ email: "delete-owner@test.dev", username: "deleteowner", displayName: "Owner" })
    .returning();
  const [stranger] = await dbModule.db
    .insert(schema.users)
    .values({
      email: "delete-stranger@test.dev",
      username: "deletestranger",
      displayName: "Stranger",
    })
    .returning();
  ownerId = owner.id;
  strangerId = stranger.id;
  sessionUserId = ownerId;
});

describe.skipIf(!hasDb)("deleteEventAction", () => {
  it("owner deletes event: cascades all dependent data and kills the share link", async () => {
    const { event } = await queries.createEventRecord("Trip to delete", ["Alice", "Bob"], ownerId);
    const token = event.shareToken;

    const detail = await queries.getEventByToken(token);
    expect(detail).not.toBeNull();
    const [alice] = detail!.participants.filter((p) => p.name === "Alice");

    await actions.saveExpenseAction(token, {
      payerId: alice.id,
      description: "Dinner",
      taxCents: 0,
      tipCents: 0,
      totalCents: 3000,
      splitMode: "itemized",
      leftover: "proportional",
      items: [{ name: "Tacos", amountCents: 3000, participantIds: [alice.id] }],
      shares: [],
    });

    const expenseRows = await queries.getExpenses(event.id);
    expect(expenseRows).toHaveLength(1);
    // Other test files share the database, so check only this event's rows.
    const lineItemIds = expenseRows[0].items.map((i) => i.item.id);
    expect(lineItemIds).toHaveLength(1);

    await expect(actions.deleteEventAction(token)).rejects.toThrow("NEXT_REDIRECT:/tabs");
    expect(redirectCalls.at(-1)).toBe("/tabs");

    // Share link is invalidated immediately.
    expect(await queries.getEventByToken(token)).toBeNull();

    // Cascade cleanup across every dependent table.
    expect(
      await dbModule.db
        .select()
        .from(schema.participants)
        .where(eq(schema.participants.eventId, event.id)),
    ).toHaveLength(0);
    expect(
      await dbModule.db.select().from(schema.expenses).where(eq(schema.expenses.eventId, event.id)),
    ).toHaveLength(0);
    expect(
      await dbModule.db
        .select()
        .from(schema.lineItems)
        .where(inArray(schema.lineItems.id, lineItemIds)),
    ).toHaveLength(0);
    expect(
      await dbModule.db
        .select()
        .from(schema.expenseShares)
        .where(inArray(schema.expenseShares.lineItemId, lineItemIds)),
    ).toHaveLength(0);

    // Owner's other events are untouched.
    const remaining = await queries.getOwnedEvents(ownerId);
    expect(remaining.find((e) => e.id === event.id)).toBeUndefined();
  });

  it("owner deletes an event that has recorded payments and a group", async () => {
    const { event, participants } = await queries.createEventRecord(
      "Settled trip",
      ["Alice", "Bob"],
      ownerId,
    );
    const token = event.shareToken;
    const [alice, bob] = participants;
    expect(await actions.createGroupAction(token, "Both", [alice.id, bob.id])).toMatchObject({
      ok: true,
    });
    expect(
      await actions.createPaymentAction(token, {
        fromParticipantId: alice.id,
        toParticipantId: bob.id,
        amountCents: 1234,
      }),
    ).toEqual({ ok: true });
    expect(await queries.getPaymentsForEvent(event.id)).toHaveLength(1);

    await expect(actions.deleteEventAction(token)).rejects.toThrow("NEXT_REDIRECT:/tabs");

    expect(await queries.getEventByToken(token)).toBeNull();
    expect(await queries.getPaymentsForEvent(event.id)).toHaveLength(0);
    expect(await queries.getGroupsForEvent(event.id)).toHaveLength(0);
  });

  it("non-owner cannot delete: redirected back with error and event survives", async () => {
    const { event } = await queries.createEventRecord(
      "Trip that survives",
      ["Alice", "Bob"],
      ownerId,
    );
    const token = event.shareToken;

    sessionUserId = strangerId;
    await expect(actions.deleteEventAction(token)).rejects.toThrow(
      `NEXT_REDIRECT:/e/${token}?deleteError=only_owner`,
    );
    expect(redirectCalls.at(-1)).toBe(`/e/${token}?deleteError=only_owner`);

    // Event was not deleted by the unauthorized attempt.
    expect(await queries.getEventByToken(token)).not.toBeNull();
    sessionUserId = ownerId;
  });

  it("deleting an unknown token redirects home", async () => {
    await expect(actions.deleteEventAction("no-such-token")).rejects.toThrow("NEXT_REDIRECT:/");
    expect(redirectCalls.at(-1)).toBe("/");
  });
});
