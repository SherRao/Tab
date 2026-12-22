import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";

// The monthly count covers the whole table, so this is the only file that writes to it.
let limits: typeof import("@/lib/scan-limits");
let db: typeof import("@/db").db;
let schema: typeof import("@/db/schema");
let ana: number;
let ben: number;

const NOW = new Date("2026-03-15T12:00:00Z");
const HOUR_MS = 60 * 60 * 1000;
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * HOUR_MS);

beforeAll(async () => {
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  limits = await import("@/lib/scan-limits");
  const users = await db
    .insert(schema.users)
    .values(
      ["ana", "ben"].map((name) => ({
        email: `scans-${name}@test.dev`,
        username: `scans${name}`,
        displayName: name,
      })),
    )
    .returning();
  [ana, ben] = users.map((u) => u.id);
});

beforeEach(async () => {
  vi.stubEnv("RECEIPT_SCAN_DAILY_LIMIT", undefined);
  vi.stubEnv("RECEIPT_SCAN_MONTHLY_LIMIT", undefined);
  if (hasDb) await db.delete(schema.receiptScans);
});

afterAll(() => {
  vi.unstubAllEnvs();
});

async function addScans(userId: number | null, n: number, createdAt: Date) {
  await db
    .insert(schema.receiptScans)
    .values(Array.from({ length: n }, () => ({ userId, createdAt })));
}

const scanCount = () => db.$count(schema.receiptScans);
const dailyRefusal = (scans: number) => ({ code: "scan_daily_limit", values: { scans } });
const monthlyRefusal = { code: "scan_monthly_limit" };

describe.skipIf(!hasDb)("per-person limit", () => {
  it("refuses the 21st scan in 24 hours, for that person only", async () => {
    await addScans(ana, 19, hoursAgo(1));
    await limits.reserveScan(ana, NOW);
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(dailyRefusal(20));
    expect(await scanCount()).toBe(20);
    await expect(limits.reserveScan(ben, NOW)).resolves.toEqual(expect.any(Number));
  });

  it("counts a scan for exactly 24 hours", async () => {
    await addScans(ana, 19, hoursAgo(1));
    await addScans(ana, 1, new Date(hoursAgo(24).getTime() + 1));
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(dailyRefusal(20));
    await expect(limits.reserveScan(ana, new Date(NOW.getTime() + 1))).resolves.toEqual(
      expect.any(Number),
    );
  });

  it("can be set to another number", async () => {
    vi.stubEnv("RECEIPT_SCAN_DAILY_LIMIT", "2");
    await addScans(ana, 2, hoursAgo(1));
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(dailyRefusal(2));
  });

  it("can be turned off, with the monthly limit still enforced", async () => {
    vi.stubEnv("RECEIPT_SCAN_DAILY_LIMIT", "off");
    vi.stubEnv("RECEIPT_SCAN_MONTHLY_LIMIT", "31");
    await addScans(ana, 30, hoursAgo(1));
    await limits.reserveScan(ana, NOW);
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(monthlyRefusal);
  });

  it.each(["0", "-5", "2.5", "20 scans", "none", ""])(
    "stays at 20 when set to %j",
    async (value) => {
      vi.stubEnv("RECEIPT_SCAN_DAILY_LIMIT", value);
      await addScans(ana, 20, hoursAgo(1));
      await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(dailyRefusal(20));
    },
  );
});

describe.skipIf(!hasDb)("monthly limit", () => {
  it("refuses the 501st scan of the month, whoever made the others", async () => {
    await addScans(null, 499, hoursAgo(48));
    await limits.reserveScan(ana, NOW);
    await expect(limits.reserveScan(ben, NOW)).rejects.toMatchObject(monthlyRefusal);
  });

  it("starts again at midnight UTC on the 1st", async () => {
    vi.stubEnv("RECEIPT_SCAN_MONTHLY_LIMIT", "1");
    const lastMoment = new Date("2026-02-28T23:59:59.999Z");
    const firstMoment = new Date("2026-03-01T00:00:00Z");
    await addScans(ana, 1, lastMoment);
    await expect(limits.reserveScan(ben, lastMoment)).rejects.toMatchObject(monthlyRefusal);
    await limits.reserveScan(ben, firstMoment);
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(monthlyRefusal);
  });

  it.each(["off", "0", "lots"])("stays at 500 when set to %j", async (value) => {
    vi.stubEnv("RECEIPT_SCAN_MONTHLY_LIMIT", value);
    await addScans(null, 500, hoursAgo(48));
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(monthlyRefusal);
  });
});

describe.skipIf(!hasDb)("reservations", () => {
  it("give the last scan to only one of two at the same moment", async () => {
    await addScans(ana, 19, hoursAgo(1));
    const results = await Promise.allSettled([
      limits.reserveScan(ana, NOW),
      limits.reserveScan(ana, NOW),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await scanCount()).toBe(20);
  });

  it("stop counting once released", async () => {
    vi.stubEnv("RECEIPT_SCAN_DAILY_LIMIT", "1");
    const id = await limits.reserveScan(ana, NOW);
    await expect(limits.reserveScan(ana, NOW)).rejects.toMatchObject(dailyRefusal(1));
    await limits.releaseScan(id);
    await expect(limits.reserveScan(ana, NOW)).resolves.toEqual(expect.any(Number));
  });

  it("purge rows from before last month", async () => {
    await addScans(ana, 3, new Date("2026-01-31T23:59:59.999Z"));
    await addScans(ana, 2, new Date("2026-02-01T00:00:00Z"));
    await limits.reserveScan(ana, NOW);
    expect(await scanCount()).toBe(3);
  });

  it("outlive the account that made them", async () => {
    const [gone] = await db
      .insert(schema.users)
      .values({ email: "scans-gone@test.dev", username: "scansgone", displayName: "Gone" })
      .returning();
    await limits.reserveScan(gone.id, NOW);
    await db.delete(schema.users).where(eq(schema.users.id, gone.id));
    expect(await scanCount()).toBe(1);
  });
});

describe.skipIf(!hasDb)("monthlyScanUsage", () => {
  it("counts scans since the 1st (UTC) against the cap in force", async () => {
    vi.stubEnv("RECEIPT_SCAN_MONTHLY_LIMIT", "500");
    await addScans(ana, 4, new Date("2026-02-28T23:59:59.999Z"));
    await addScans(ana, 40, new Date("2026-03-01T00:00:00Z"));
    await addScans(ben, 2, hoursAgo(1));
    expect(await limits.monthlyScanUsage(NOW)).toEqual({ used: 42, limit: 500 });
  });

  it("reports the default cap when none is set", async () => {
    expect(await limits.monthlyScanUsage(NOW)).toEqual({ used: 0, limit: 500 });
  });
});
