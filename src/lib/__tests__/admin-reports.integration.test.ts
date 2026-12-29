import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import postgres from "postgres";
import { sql } from "drizzle-orm";
import { hasDb } from "./test-db";

/**
 * The admin reports count every account and tab in the database, so this file
 * reads them in its own database (`<test db>_admin_reports`), created and
 * migrated here, instead of the shared test database other files write to.
 */
let dbName = "";
let adminUrl = "";

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let queries: typeof import("@/lib/queries");
let participantsLib: typeof import("@/lib/participants");

const NOW = new Date("2026-06-15T12:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

let seq = 0;

async function seedUser(createdAt = daysAgo(60)) {
  const n = ++seq;
  const [user] = await dbModule.db
    .insert(schema.users)
    .values({ email: `ar-${n}@test.dev`, username: `ar${n}`, displayName: `User ${n}`, createdAt })
    .returning();
  return user;
}

async function seedTab(opts: {
  name?: string;
  ownerId?: number | null;
  createdAt?: Date;
  currency?: string;
}) {
  const n = ++seq;
  const [event] = await dbModule.db
    .insert(schema.events)
    .values({
      name: opts.name ?? `Tab ${n}`,
      shareToken: `ar-token-${n}`,
      ownerId: opts.ownerId ?? null,
      currency: opts.currency ?? "CAD",
      createdAt: opts.createdAt ?? daysAgo(60),
    })
    .returning();
  return event;
}

async function seedPerson(
  eventId: number,
  fields: { userId?: number; invitedUserId?: number; email?: string; invitedAt?: Date } = {},
) {
  const [person] = await dbModule.db
    .insert(schema.participants)
    .values({ eventId, name: `Person ${++seq}`, ...fields })
    .returning();
  return person;
}

async function seedReceipt(eventId: number, payerId: number, totalCents: number) {
  await dbModule.db.insert(schema.expenses).values({ eventId, payerId, totalCents });
}

beforeAll(async () => {
  if (!hasDb) return;
  const url = new URL(process.env.POSTGRES_URL!);
  dbName = `${decodeURIComponent(url.pathname.slice(1))}_admin_reports`;
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error(`Unexpected database name ${dbName}`);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  adminUrl = admin.toString();
  const client = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await client.unsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
    await client.unsafe(`CREATE DATABASE "${dbName}"`);
  } finally {
    await client.end();
  }
  url.pathname = `/${dbName}`;
  process.env.POSTGRES_URL = url.toString();

  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  queries = await import("@/lib/queries");
  participantsLib = await import("@/lib/participants");
}, 60_000);

afterAll(async () => {
  if (!hasDb) return;
  const client = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await client.unsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  } finally {
    await client.end();
  }
});

beforeEach(async () => {
  if (!hasDb) return;
  await dbModule.db.execute(sql`truncate users, events restart identity cascade`);
});

describe.skipIf(!hasDb)("getAdminOverviewCounts", () => {
  it("counts an empty platform as zeros", async () => {
    expect(await queries.getAdminOverviewCounts(NOW)).toEqual({
      accounts: { total: 0, week: 0, month: 0 },
      activeAccounts: 0,
      googleConnections: 0,
      tabs: { total: 0, week: 0, month: 0 },
      people: { linked: 0, invited: 0, guest: 0 },
      receipts: 0,
      payments: 0,
    });
  });

  it("counts new accounts and tabs over 7 and 30 days", async () => {
    for (let i = 0; i < 3; i++) await seedUser(daysAgo(2));
    for (let i = 0; i < 2; i++) await seedUser(daysAgo(20));
    for (let i = 0; i < 7; i++) await seedUser(daysAgo(60));
    await seedTab({ createdAt: daysAgo(1) });
    await seedTab({ createdAt: daysAgo(10) });
    await seedTab({ createdAt: daysAgo(40) });

    const counts = await queries.getAdminOverviewCounts(NOW);
    expect(counts.accounts).toEqual({ total: 12, week: 3, month: 5 });
    expect(counts.tabs).toEqual({ total: 3, week: 1, month: 2 });
  });

  it("counts accounts with an unexpired session once each", async () => {
    const expired = await seedUser();
    const active = await seedUser();
    await seedUser();
    await dbModule.db.insert(schema.sessions).values([
      { userId: expired.id, tokenHash: "ar-expired", expiresAt: daysAgo(1) },
      { userId: active.id, tokenHash: "ar-active-1", expiresAt: daysAgo(-5) },
      { userId: active.id, tokenHash: "ar-active-2", expiresAt: daysAgo(-20) },
    ]);
    expect((await queries.getAdminOverviewCounts(NOW)).activeAccounts).toBe(1);
  });

  it("counts Google connections, receipts, and payments", async () => {
    const ana = await seedUser();
    await seedUser();
    await dbModule.db
      .insert(schema.userIdentities)
      .values({ userId: ana.id, provider: "google", subject: "ar-sub", email: "ana@gmail.test" });
    const tab = await seedTab({ ownerId: ana.id });
    const a = await seedPerson(tab.id, { userId: ana.id });
    const b = await seedPerson(tab.id);
    await seedReceipt(tab.id, a.id, 1000);
    await seedReceipt(tab.id, b.id, 500);
    await dbModule.db.insert(schema.payments).values({
      eventId: tab.id,
      fromParticipantId: b.id,
      toParticipantId: a.id,
      amountCents: 500,
    });

    const counts = await queries.getAdminOverviewCounts(NOW);
    expect(counts.googleConnections).toBe(1);
    expect(counts.receipts).toBe(2);
    expect(counts.payments).toBe(1);
  });

  it("counts people by state the way participantState decides it", async () => {
    const ana = await seedUser();
    const tab = await seedTab({});
    await seedPerson(tab.id, { userId: ana.id });
    await seedPerson(tab.id, { userId: (await seedUser()).id, email: "x@test.dev" });
    await seedPerson(tab.id, { email: "invited@test.dev", invitedAt: daysAgo(1) });
    await seedPerson(tab.id, { invitedUserId: (await seedUser()).id });
    await seedPerson(tab.id, { email: "not-yet@test.dev" });
    await seedPerson(tab.id, { invitedAt: daysAgo(1) });
    await seedPerson(tab.id);

    const rows = await dbModule.db.select().from(schema.participants);
    const expected = { linked: 0, invited: 0, guest: 0 };
    for (const row of rows) expected[participantsLib.participantState(row)]++;
    expect(expected).toEqual({ linked: 2, invited: 2, guest: 3 });
    expect((await queries.getAdminOverviewCounts(NOW)).people).toEqual(expected);
  });
});

describe.skipIf(!hasDb)("getAdminAccountsPage", () => {
  const read = (offset = 0) => queries.getAdminAccountsPage({ limit: 20, offset }, NOW);

  it("lists accounts newest first, ties by newest id", async () => {
    const old = await seedUser(daysAgo(3));
    const tied = await seedUser(daysAgo(3));
    const newest = await seedUser(daysAgo(1));

    const page = await read();
    expect(page).toMatchObject({ total: 3, hasMore: false });
    expect(page.rows.map((r) => r.username)).toEqual([
      newest.username,
      tied.username,
      old.username,
    ]);
    expect(page.rows[0]).toEqual({
      displayName: newest.displayName,
      username: newest.username,
      email: newest.email,
      createdAt: newest.createdAt,
      active: false,
      google: false,
      tabs: 0,
    });
  });

  it("marks active and Google accounts, one row each, agreeing with the overview", async () => {
    const expired = await seedUser(daysAgo(1));
    const active = await seedUser(daysAgo(2));
    await dbModule.db.insert(schema.sessions).values([
      { userId: expired.id, tokenHash: "aa-expired", expiresAt: daysAgo(1) },
      { userId: active.id, tokenHash: "aa-active-1", expiresAt: daysAgo(-5) },
      { userId: active.id, tokenHash: "aa-active-2", expiresAt: daysAgo(-20) },
    ]);
    await dbModule.db
      .insert(schema.userIdentities)
      .values({ userId: active.id, provider: "google", subject: "aa-g", email: "other@test.dev" });

    const [page, counts] = await Promise.all([read(), queries.getAdminOverviewCounts(NOW)]);
    expect(page.rows.map((r) => [r.username, r.active, r.google])).toEqual([
      [expired.username, false, false],
      [active.username, true, true],
    ]);
    expect(counts.activeAccounts).toBe(1);
    expect(JSON.stringify(page)).not.toContain("other@test.dev");
  });

  it("counts owned and joined tabs once each", async () => {
    const ana = await seedUser(daysAgo(1));
    const ben = await seedUser(daysAgo(2));
    const both = await seedTab({ ownerId: ana.id });
    await seedPerson(both.id, { userId: ana.id });
    await seedTab({ ownerId: ana.id });
    const joined = await seedTab({ ownerId: ben.id });
    await seedPerson(joined.id, { userId: ana.id });

    const { rows } = await read();
    expect(rows.map((r) => [r.username, r.tabs])).toEqual([
      [ana.username, 3],
      [ben.username, 1],
    ]);
  });

  it("leaves out people invited by email who have no account", async () => {
    const tab = await seedTab({});
    await seedPerson(tab.id, { email: "invited@test.dev", invitedAt: daysAgo(1) });
    expect(await read()).toEqual({ total: 0, rows: [], hasMore: false });
  });

  it("pages 45 accounts as 20 / 20 / 5", async () => {
    const seeded = [];
    for (let i = 0; i < 45; i++) seeded.push(await seedUser(daysAgo(45 - i)));
    const pages = await Promise.all([0, 20, 40].map(read));
    expect(pages.map((p) => p.rows.length)).toEqual([20, 20, 5]);
    expect(pages.map((p) => p.hasMore)).toEqual([true, true, false]);
    expect(pages[2].rows.at(-1)?.username).toBe(seeded[0].username);
  });
});

describe.skipIf(!hasDb)("getAdminTabsPage", () => {
  it("lists tabs newest first, ties by newest id, with owner, people, receipts, and total", async () => {
    const ana = await seedUser();
    const ski = await seedTab({ name: "Ski trip", ownerId: ana.id, createdAt: daysAgo(1) });
    const dinner = await seedTab({ name: "Dinner", ownerId: ana.id, createdAt: daysAgo(0) });
    const lunch = await seedTab({ name: "Lunch", ownerId: ana.id, createdAt: daysAgo(1) });
    const a = await seedPerson(dinner.id, { userId: ana.id });
    await seedPerson(dinner.id);
    await seedReceipt(dinner.id, a.id, 1050);
    await seedReceipt(dinner.id, a.id, 2001);

    const page = await queries.getAdminTabsPage({ limit: 20, offset: 0 });
    expect(page.total).toBe(3);
    expect(page.hasMore).toBe(false);
    expect(page.rows.map((r) => r.name)).toEqual(["Dinner", "Lunch", "Ski trip"]);
    expect(page.rows[0]).toEqual({
      name: "Dinner",
      shareToken: dinner.shareToken,
      createdAt: dinner.createdAt,
      currency: "CAD",
      ownerUsername: ana.username,
      people: 2,
      receipts: 2,
      totalCents: 3051,
    });
    expect(page.rows[1]).toMatchObject({ people: 0, receipts: 0, totalCents: 0 });
    expect(lunch.id).toBeGreaterThan(ski.id); // same created_at: the newer id comes first
  });

  it("shows no owner for a tab that has none", async () => {
    // Tabs can't lose their owner through an account deletion (RESTRICT), but
    // rows from before that rule may have a null owner, so the report must cope.
    const owner = await seedUser();
    const orphan = await seedTab({ name: "Orphan", ownerId: owner.id });
    await dbModule.db
      .update(schema.events)
      .set({ ownerId: null })
      .where(sql`${schema.events.id} = ${orphan.id}`);
    const [row] = (await queries.getAdminTabsPage({ limit: 20, offset: 0 })).rows;
    expect(row).toMatchObject({ name: "Orphan", ownerUsername: null });
  });

  it("pages 45 tabs as 20 / 20 / 5", async () => {
    for (let i = 0; i < 45; i++) await seedTab({ name: `T${i}`, createdAt: daysAgo(45 - i) });
    const pages = await Promise.all(
      [0, 20, 40].map((offset) => queries.getAdminTabsPage({ limit: 20, offset })),
    );
    expect(pages.map((p) => p.rows.length)).toEqual([20, 20, 5]);
    expect(pages.map((p) => p.hasMore)).toEqual([true, true, false]);
    expect(pages.map((p) => p.total)).toEqual([45, 45, 45]);
    expect(pages[0].rows[0].name).toBe("T44");
    expect(pages[2].rows.map((r) => r.name)).toEqual(["T4", "T3", "T2", "T1", "T0"]);
  });
});
