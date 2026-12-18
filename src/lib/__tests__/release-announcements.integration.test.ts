import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import postgres from "postgres";
import { and, eq } from "drizzle-orm";
import { hasDb } from "./test-db";

const sendEmailBatchMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email")>()),
  sendEmailBatch: (...args: unknown[]) => sendEmailBatchMock(...args),
}));

/**
 * A release reaches every account in the database, so this file announces in
 * its own database (`<test db>_releases`), created and migrated here, instead
 * of the shared test database other files assert notification counts in.
 */
let dbName = "";
let adminUrl = "";

let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let lib: typeof import("@/lib/release-announcements");

const EMAIL = { subject: "What's new in Tab: Test", text: "text", html: "<p>html</p>" };

let seq = 0;
let versionSeq = 0;
const nextVersion = () => `1.${++versionSeq}.0`;

type User = { id: number; email: string };

async function seedUsers(count: number, prefs?: { inApp: boolean; email: boolean }) {
  const rows = Array.from({ length: count }, () => {
    const n = ++seq;
    return { email: `ra-${n}@test.dev`, username: `ra${n}`, displayName: `User ${n}` };
  });
  const users: User[] = await dbModule.db
    .insert(schema.users)
    .values(rows)
    .returning({ id: schema.users.id, email: schema.users.email });
  if (prefs) {
    await dbModule.db
      .insert(schema.notificationPreferences)
      .values(users.map((u) => ({ userId: u.id, category: "releases" as const, ...prefs })));
  }
  return users;
}

async function releaseRows(version: string) {
  return dbModule.db
    .select({
      userId: schema.notifications.userId,
      eventId: schema.notifications.eventId,
      actorUserId: schema.notifications.actorUserId,
    })
    .from(schema.notifications)
    .innerJoin(schema.releases, eq(schema.releases.id, schema.notifications.releaseId))
    .where(eq(schema.releases.version, version));
}

/** Every address emailed so far, in send order. */
function emailedAddresses(): string[] {
  return sendEmailBatchMock.mock.calls.flatMap(([messages]) =>
    (messages as Array<{ to: string }>).map((m) => m.to),
  );
}

async function clearUsers() {
  await dbModule.db.delete(schema.users);
}

beforeAll(async () => {
  if (!hasDb) return;
  const url = new URL(process.env.POSTGRES_URL!);
  dbName = `${decodeURIComponent(url.pathname.slice(1))}_releases`;
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error(`Unexpected database name ${dbName}`);
  const admin = new URL(url);
  admin.pathname = "/postgres";
  adminUrl = admin.toString();
  const sql = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await sql.unsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
    await sql.unsafe(`CREATE DATABASE "${dbName}"`);
  } finally {
    await sql.end();
  }
  url.pathname = `/${dbName}`;
  process.env.POSTGRES_URL = url.toString();

  dbModule = await import("@/db");
  await dbModule.runMigrations();
  schema = await import("@/db/schema");
  lib = await import("@/lib/release-announcements");
}, 60_000);

afterAll(async () => {
  if (!hasDb) return;
  const sql = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await sql.unsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  } finally {
    await sql.end();
  }
});

beforeEach(async () => {
  sendEmailBatchMock.mockReset();
  sendEmailBatchMock.mockResolvedValue(true);
  if (hasDb) await clearUsers();
});

describe.skipIf(!hasDb)("announceRelease", () => {
  it("notifies in the app by default and emails only people who opted in", async () => {
    const [plain] = await seedUsers(1);
    const [noInApp] = await seedUsers(1, { inApp: false, email: false });
    const [optedIn] = await seedUsers(1, { inApp: true, email: true });
    const version = nextVersion();

    expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
      status: "done",
      notified: 2,
      emailed: 1,
    });

    const rows = await releaseRows(version);
    expect(rows.map((r) => r.userId).sort((a, b) => a - b)).toEqual([plain.id, optedIn.id]);
    expect(rows.every((r) => r.eventId === null && r.actorUserId === null)).toBe(true);
    expect(rows.map((r) => r.userId)).not.toContain(noInApp.id);

    expect(sendEmailBatchMock).toHaveBeenCalledTimes(1);
    expect(sendEmailBatchMock).toHaveBeenCalledWith([{ to: optedIn.email, ...EMAIL }], {
      idempotencyKey: `release-${version}-0`,
    });
  });

  it("adds nothing when called again", async () => {
    await seedUsers(2);
    await seedUsers(1, { inApp: true, email: true });
    const version = nextVersion();
    await lib.announceRelease(version, { email: EMAIL });
    expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
      status: "done",
      notified: 0,
      emailed: 0,
    });
    expect(await releaseRows(version)).toHaveLength(3);
    expect(sendEmailBatchMock).toHaveBeenCalledTimes(1);
  });

  it("emails over several calls when more opted in than one call sends", async () => {
    const opted = await seedUsers(501, { inApp: true, email: true });
    const version = nextVersion();

    expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
      status: "in_progress",
      notified: 501,
      emailed: 500,
    });
    expect(sendEmailBatchMock).toHaveBeenCalledTimes(5);
    expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
      status: "done",
      notified: 0,
      emailed: 1,
    });

    const addresses = emailedAddresses();
    expect(addresses).toHaveLength(501);
    expect(new Set(addresses).size).toBe(501);
    expect([...addresses].sort()).toEqual(opted.map((u) => u.email).sort());
    const keys = sendEmailBatchMock.mock.calls.map(([, options]) => options.idempotencyKey);
    expect(keys[0]).toBe(`release-${version}-0`);
    expect(keys[5]).toBe(`release-${version}-${opted[499].id}`);
    expect(new Set(keys).size).toBe(6);
  });

  it("keeps the cursor before a failed batch and retries it with the same key", async () => {
    const opted = await seedUsers(150, { inApp: true, email: true });
    const version = nextVersion();
    sendEmailBatchMock.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
      status: "email_failed",
      notified: 150,
      emailed: 100,
    });
    const [release] = await dbModule.db
      .select()
      .from(schema.releases)
      .where(eq(schema.releases.version, version));
    expect(release.emailCursor).toBe(opted[99].id);
    expect(release.emailsDoneAt).toBeNull();

    expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
      status: "done",
      notified: 0,
      emailed: 50,
    });
    const keys = sendEmailBatchMock.mock.calls.map(([, options]) => options.idempotencyKey);
    expect(keys).toEqual([
      `release-${version}-0`,
      `release-${version}-${opted[99].id}`,
      `release-${version}-${opted[99].id}`,
    ]);
    // The failed batch is resent whole; Resend drops a repeat of a delivered key.
    expect(sendEmailBatchMock.mock.calls[2][0]).toHaveLength(50);
  });

  it("leaves out accounts created after the release was recorded", async () => {
    await seedUsers(101, { inApp: true, email: true });
    const version = nextVersion();
    sendEmailBatchMock.mockResolvedValueOnce(false);
    expect((await lib.announceRelease(version, { email: EMAIL })).status).toBe("email_failed");

    const [late] = await seedUsers(1, { inApp: true, email: true });
    expect((await lib.announceRelease(version, { email: EMAIL })).status).toBe("done");

    expect((await releaseRows(version)).map((r) => r.userId)).not.toContain(late.id);
    expect(emailedAddresses()).not.toContain(late.email);
  });

  it("reports busy while another call holds the release", async () => {
    await seedUsers(1, { inApp: true, email: true });
    const version = nextVersion();
    sendEmailBatchMock.mockResolvedValueOnce(false);
    await lib.announceRelease(version, { email: EMAIL });

    await dbModule.db.transaction(async (tx) => {
      await tx
        .select()
        .from(schema.releases)
        .where(eq(schema.releases.version, version))
        .for("update");
      expect(await lib.announceRelease(version, { email: EMAIL })).toEqual({
        status: "busy",
        notified: 0,
      });
    });
    expect(sendEmailBatchMock).toHaveBeenCalledTimes(1);
  });

  it("goes with the account and leaves tab notifications alone", async () => {
    const [maya, sam, jo] = await seedUsers(3);
    const [event] = await dbModule.db
      .insert(schema.events)
      .values({ name: "Tofino weekend", shareToken: `ra-tok-${seq}`, ownerId: maya.id })
      .returning();
    await dbModule.db
      .insert(schema.notifications)
      .values({ userId: sam.id, type: "added_to_tab", eventId: event.id, actorUserId: maya.id });
    const version = nextVersion();
    await lib.announceRelease(version, { email: EMAIL });
    expect(await releaseRows(version)).toHaveLength(3);

    await dbModule.db.delete(schema.users).where(eq(schema.users.id, jo.id));

    expect((await releaseRows(version)).map((r) => r.userId).sort((a, b) => a - b)).toEqual([
      maya.id,
      sam.id,
    ]);
    const samTab = await dbModule.db
      .select({ type: schema.notifications.type, eventId: schema.notifications.eventId })
      .from(schema.notifications)
      .where(
        and(eq(schema.notifications.userId, sam.id), eq(schema.notifications.type, "added_to_tab")),
      );
    expect(samTab).toEqual([{ type: "added_to_tab", eventId: event.id }]);
  });
});
