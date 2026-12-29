import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY_MS } from "../auto-settle-rules";
import { hasDb, useOwnDatabase } from "./test-db";

const sendEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email")>()),
  sendEmail,
}));

const SECRET = "test-cron-secret";

let dropDatabase = async () => {};
let db: (typeof import("@/db"))["db"];
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let runAutoSettle: (typeof import("@/lib/auto-settle"))["runAutoSettle"];
let GET: (typeof import("@/app/api/tabs/auto-settle/route"))["GET"];
let ownerId: number;

// A run reaches every tab, so it can't share a database with other files.
beforeAll(async () => {
  if (!hasDb) return;
  dropDatabase = await useOwnDatabase("autosettle");
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  ({ runAutoSettle } = await import("@/lib/auto-settle"));
  ({ GET } = await import("@/app/api/tabs/auto-settle/route"));
}, 60_000);

afterAll(() => dropDatabase());

beforeEach(async () => {
  sendEmail.mockReset().mockResolvedValue(true);
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("VERCEL_ENV", "production");
  if (!hasDb) return;
  await db.delete(schema.events);
  await db.delete(schema.users);
  const [owner] = await db
    .insert(schema.users)
    .values({ email: "owner@test.dev", username: "owner", displayName: "Olive" })
    .returning();
  ownerId = owner.id;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const start = new Date("2026-12-01T15:00:00Z");
const day = (n: number) => new Date(start.getTime() + n * DAY_MS);

/**
 * A tab last changed on day 0: a 1000-cent receipt A paid for A, B, and C, who
 * owe 333 cents each, less what each has paid back.
 */
async function seedTab(paid: number[] = [], { owned = true, receipt = true } = {}) {
  const { event, participants } = await queries.createEventRecord(
    "Cabin",
    ["A", "B", "C"],
    owned ? ownerId : null,
  );
  const [a, b, c] = participants.map((p) => p.id);
  if (receipt) {
    await db
      .insert(schema.expenses)
      .values({ eventId: event.id, payerId: a, totalCents: 1000, splitMode: "even" });
  }
  const from = [b, c];
  if (paid.length > 0) {
    await db.insert(schema.payments).values(
      paid.map((amountCents, i) => ({
        eventId: event.id,
        fromParticipantId: from[i],
        toParticipantId: a,
        amountCents,
      })),
    );
  }
  await touch(event.id, day(0));
  return event.id;
}

const touch = (id: number, at: Date) =>
  db.update(schema.events).set({ lastActivityAt: at }).where(eq(schema.events.id, id));

const isSettled = async (id: number) => {
  const [row] = await db
    .select({ settled: schema.events.settled })
    .from(schema.events)
    .where(eq(schema.events.id, id));
  return row.settled;
};

const warnings = (id: number) =>
  db
    .select({ userId: schema.notifications.userId, actor: schema.notifications.actorUserId })
    .from(schema.notifications)
    .where(
      and(eq(schema.notifications.eventId, id), eq(schema.notifications.type, "tab_settling")),
    );

describe.skipIf(!hasDb)("runAutoSettle", () => {
  it("settles a paid-up tab after 7 days, but not one cent short", async () => {
    const even = await seedTab([333, 333]);
    const short = await seedTab([333, 332]);
    await runAutoSettle(day(6));
    expect(await isSettled(even)).toBe(false);
    expect(await runAutoSettle(day(7))).toEqual({ settled: 1, warned: 0, failed: 0 });
    expect([await isSettled(even), await isSettled(short)]).toEqual([true, false]);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("warns the owner once at 27 days, then settles 3 days later, changing no money", async () => {
    const id = await seedTab([100]);
    expect(await runAutoSettle(day(27))).toEqual({ settled: 0, warned: 1, failed: 0 });
    expect(await runAutoSettle(day(27))).toEqual({ settled: 0, warned: 0, failed: 0 });
    expect(await runAutoSettle(day(29))).toEqual({ settled: 0, warned: 0, failed: 0 });
    expect(await warnings(id)).toEqual([{ userId: ownerId, actor: null }]);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][0]).toMatchObject({
      to: "owner@test.dev",
      subject: '"Cabin" will be marked settled soon',
    });

    const money = async () => [
      await queries.getExpenses(id),
      await queries.getPaymentsForEvent(id),
    ];
    const before = await money();
    expect(await runAutoSettle(day(30))).toEqual({ settled: 1, warned: 0, failed: 0 });
    expect(await isSettled(id)).toBe(true);
    expect(await money()).toEqual(before);
    expect(await runAutoSettle(day(31))).toEqual({ settled: 0, warned: 0, failed: 0 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("drops the warning when something changes, and warns again 27 days later", async () => {
    const id = await seedTab();
    await runAutoSettle(day(27));
    await touch(id, day(28));
    await runAutoSettle(day(31));
    expect(await isSettled(id)).toBe(false);
    expect(await runAutoSettle(day(55))).toEqual({ settled: 0, warned: 1, failed: 0 });
    expect(await warnings(id)).toHaveLength(2);
  });

  it("gives an already stale tab its 3 days", async () => {
    const id = await seedTab();
    expect(await runAutoSettle(day(60))).toMatchObject({ warned: 1, settled: 0 });
    await runAutoSettle(day(62));
    expect(await isSettled(id)).toBe(false);
    await runAutoSettle(day(63));
    expect(await isSettled(id)).toBe(true);
  });

  it("settles even when the owner's settings turn the warning off", async () => {
    const id = await seedTab();
    await db
      .insert(schema.notificationPreferences)
      .values({ userId: ownerId, category: "payments", inApp: false, email: false });
    await runAutoSettle(day(27));
    expect(await warnings(id)).toEqual([]);
    expect(sendEmail).not.toHaveBeenCalled();
    await runAutoSettle(day(30));
    expect(await isSettled(id)).toBe(true);
  });

  it("settles an empty tab and a draft at 30 days, and leaves an ownerless one", async () => {
    const empty = await seedTab([], { receipt: false });
    const draft = await seedTab();
    await db.update(schema.events).set({ draft: true }).where(eq(schema.events.id, draft));
    const ownerless = await seedTab([333, 333], { owned: false });
    await runAutoSettle(day(29));
    expect(await isSettled(empty)).toBe(false);
    await runAutoSettle(day(32));
    expect(await isSettled(empty)).toBe(true);
    const [row] = await db.select().from(schema.events).where(eq(schema.events.id, draft));
    expect(row).toMatchObject({ settled: true, draft: false });
    expect(await isSettled(ownerless)).toBe(false);
  });

  it("leaves a tab alone when it changes while the run is looking at it", async () => {
    const even = await seedTab([333, 333]);
    const unpaid = await seedTab();
    const standing = queries.getTabStanding;
    vi.spyOn(queries, "getTabStanding").mockImplementation(async (id) => {
      const result = await standing(id);
      await touch(id, day(30));
      return result;
    });
    expect(await runAutoSettle(day(30))).toEqual({ settled: 0, warned: 0, failed: 0 });
    expect([await isSettled(even), await isSettled(unpaid)]).toEqual([false, false]);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("goes on past a tab that fails and past the first page", async () => {
    const broken = await seedTab([333, 333]);
    await db.insert(schema.events).values(
      Array.from({ length: 100 }, (_, i) => ({
        name: `Empty ${i}`,
        shareToken: `empty-${i}`,
        ownerId,
        lastActivityAt: day(0),
      })),
    );
    const last = await seedTab([333, 333]);
    const standing = queries.getTabStanding;
    vi.spyOn(queries, "getTabStanding").mockImplementation(async (id) => {
      if (id === broken) throw new Error("boom");
      return standing(id);
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await runAutoSettle(day(7))).toEqual({ settled: 1, warned: 0, failed: 1 });
    expect(await isSettled(last)).toBe(true);
    expect(logged).toHaveBeenCalledOnce();
  });
});

describe.skipIf(!hasDb)("GET /api/tabs/auto-settle", () => {
  const call = (authorization?: string) =>
    GET(
      new Request("http://localhost/api/tabs/auto-settle", {
        headers: authorization ? { authorization } : {},
      }),
    );
  const longAgo = new Date("2026-01-01T00:00:00Z");

  it("changes nothing without the right secret or on a preview", async () => {
    const id = await seedTab([333, 333]);
    await touch(id, longAgo);
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect((await call(SECRET)).status).toBe(401);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect((await call(`Bearer ${SECRET}`)).status).toBe(403);
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(404);
    expect(await isSettled(id)).toBe(false);
  });

  it("settles and warns, answering and logging only counts, and repeats nothing", async () => {
    const even = await seedTab([333, 333]);
    const unpaid = await seedTab();
    await touch(even, longAgo);
    await touch(unpaid, longAgo);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    const first = await call(`Bearer ${SECRET}`);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ settled: 1, warned: 1, failed: 0 });
    expect(log.mock.calls).toEqual([["[auto-settle]", '{"settled":1,"warned":1,"failed":0}']]);
    expect([await isSettled(even), await isSettled(unpaid)]).toEqual([true, false]);

    expect(await (await call(`Bearer ${SECRET}`)).json()).toEqual({
      settled: 0,
      warned: 0,
      failed: 0,
    });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });
});
