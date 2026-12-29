import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";

/**
 * Restart a tab's auto-settle clock. Every write to a tab's data calls this, in
 * the write's own transaction when it has one, or sets `lastActivityAt` itself
 * when it updates the event row.
 */
export async function touchEvent(eventId: number, conn: Pick<typeof db, "update"> = db) {
  await conn.update(events).set({ lastActivityAt: new Date() }).where(eq(events.id, eventId));
}
