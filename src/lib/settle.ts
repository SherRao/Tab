import { and, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { markTabReadyNotificationsRead } from "./notifications";

/**
 * Mark a tab settled, which also ends draft, if it's still open and `when`
 * holds. Returns whether it changed. Balances and payments stay as they are.
 */
export async function settleEvent(eventId: number, when: SQL | undefined): Promise<boolean> {
  const changed = await db
    .update(events)
    .set({ settled: true, draft: false })
    .where(and(eq(events.id, eventId), eq(events.settled, false), when))
    .returning({ id: events.id });
  if (changed.length === 0) return false;
  await markTabReadyNotificationsRead(eventId);
  return true;
}
