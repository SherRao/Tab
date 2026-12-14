import { beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";

const TOKEN = "session-renewal-token";
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "tab_session" ? { name, value: TOKEN } : undefined),
  }),
}));

const DAY_MS = 24 * 60 * 60 * 1000;

let auth: typeof import("@/lib/auth");
let dbModule: typeof import("@/db");
let schema: typeof import("@/db/schema");
let userId: number;

beforeAll(async () => {
  if (!hasDb) return;
  dbModule = await import("@/db");
  await dbModule.runMigrations();
  auth = await import("@/lib/auth");
  schema = await import("@/db/schema");
  const [user] = await dbModule.db
    .insert(schema.users)
    .values({ email: "renewal@test.dev", username: "renewaltest", displayName: "Renewal" })
    .returning();
  userId = user.id;
});

/** Load a page with a session that has `daysLeft`; returns the user and the days left after. */
async function visitWith(daysLeft: number) {
  const { db } = dbModule;
  const tokenHash = auth.hashToken(TOKEN);
  await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, tokenHash));
  await db
    .insert(schema.sessions)
    .values({ userId, tokenHash, expiresAt: new Date(Date.now() + daysLeft * DAY_MS) });
  const user = await auth.getSessionUser();
  const [row] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.tokenHash, tokenHash));
  return { user, daysLeft: (row.expiresAt.getTime() - Date.now()) / DAY_MS };
}

describe.skipIf(!hasDb)("session renewal", () => {
  it("restarts the 30 days when a session more than a day old is used", async () => {
    const visit = await visitWith(20);
    expect(visit.user?.id).toBe(userId);
    expect(visit.daysLeft).toBeCloseTo(30, 2);
  });

  it("doesn't write again within a day of the last renewal", async () => {
    expect((await visitWith(29.5)).daysLeft).toBeCloseTo(29.5, 2);
  });

  it("doesn't revive an expired session", async () => {
    const visit = await visitWith(-1);
    expect(visit.user).toBeNull();
    expect(visit.daysLeft).toBeLessThan(0);
  });
});
