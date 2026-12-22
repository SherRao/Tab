/**
 * How many receipt scans Tab pays for: a per-person cap over any 24 hours and
 * a cap for everyone over a UTC calendar month. Each scan is a `receipt_scans`
 * row, reserved before the photo goes out and released if it was never taken.
 */
import { and, count, eq, gt, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { receiptScans } from "@/db/schema";
import { ActionError } from "./action-errors";

const DEFAULT_DAILY_LIMIT = 20;
/** The free tier's pages a month. */
const DEFAULT_MONTHLY_LIMIT = 500;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Any number works, as long as nothing else takes the same advisory lock. */
const SCAN_LOCK = 215_001;

function wholeNumber(value: string | undefined): number | null {
  return value && /^[1-9]\d*$/.test(value) ? Number(value) : null;
}

/** Null when the operator turned it off. A typo keeps the default, never no limit. */
function dailyLimit(): number | null {
  const setting = process.env.RECEIPT_SCAN_DAILY_LIMIT?.trim();
  return setting === "off" ? null : (wholeNumber(setting) ?? DEFAULT_DAILY_LIMIT);
}

/** Bounds the bill, so it can't be turned off. */
function monthlyLimit(): number {
  return wholeNumber(process.env.RECEIPT_SCAN_MONTHLY_LIMIT?.trim()) ?? DEFAULT_MONTHLY_LIMIT;
}

/** Midnight UTC on the 1st, `offset` months from the one `now` is in. */
function monthStart(now: Date, offset = 0): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
}

/**
 * Count a scan against both limits and return its id, or throw the
 * `ActionError` for the limit that was reached. Also purges rows too old to
 * count, so the table stays small.
 */
export async function reserveScan(userId: number, now = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    // One reservation at a time, so two can't both take the last scan.
    await tx.execute(sql`select pg_advisory_xact_lock(${SCAN_LOCK})`);
    await tx.delete(receiptScans).where(lt(receiptScans.createdAt, monthStart(now, -1)));

    const [month] = await tx
      .select({ scans: count() })
      .from(receiptScans)
      .where(gte(receiptScans.createdAt, monthStart(now)));
    if (month.scans >= monthlyLimit()) throw new ActionError("scan_monthly_limit");

    const perDay = dailyLimit();
    if (perDay != null) {
      const dayAgo = new Date(now.getTime() - DAY_MS);
      const [day] = await tx
        .select({ scans: count() })
        .from(receiptScans)
        .where(and(eq(receiptScans.userId, userId), gt(receiptScans.createdAt, dayAgo)));
      if (day.scans >= perDay) throw new ActionError("scan_daily_limit", { scans: perDay });
    }

    const [scan] = await tx
      .insert(receiptScans)
      .values({ userId, createdAt: now })
      .returning({ id: receiptScans.id });
    return scan.id;
  });
}

/**
 * This UTC month's scans and the monthly cap in force, read the same way
 * `reserveScan` reads them, for the admin overview.
 */
export async function monthlyScanUsage(now = new Date()): Promise<{ used: number; limit: number }> {
  const [month] = await db
    .select({ scans: count() })
    .from(receiptScans)
    .where(gte(receiptScans.createdAt, monthStart(now)));
  return { used: month.scans, limit: monthlyLimit() };
}

/** Give a scan back when the photo was never taken. */
export async function releaseScan(id: number): Promise<void> {
  await db.delete(receiptScans).where(eq(receiptScans.id, id));
}
