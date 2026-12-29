import { and, asc, eq, gt, isNotNull, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { autoSettleStep, DAY_MS, EVEN_DAYS } from "./auto-settle-rules";
import { notify } from "./notifications";
import { getTabStanding } from "./queries";
import { settleEvent } from "./settle";

const PAGE_SIZE = 100;

export interface AutoSettleCounts {
  settled: number;
  warned: number;
  failed: number;
}

/** Open, owned tabs unchanged long enough that a rule might apply, by id. */
function candidatesAfter(id: number, now: Date) {
  return db
    .select({
      id: events.id,
      ownerId: events.ownerId,
      lastActivityAt: events.lastActivityAt,
      settleWarnedAt: events.settleWarnedAt,
    })
    .from(events)
    .where(
      and(
        gt(events.id, id),
        eq(events.settled, false),
        isNotNull(events.ownerId),
        lte(events.lastActivityAt, new Date(now.getTime() - EVEN_DAYS * DAY_MS)),
      ),
    )
    .orderBy(asc(events.id))
    .limit(PAGE_SIZE);
}

type Candidate = Awaited<ReturnType<typeof candidatesAfter>>[number];

/**
 * Settle or warn about one tab. Both writes need the tab unchanged since it was
 * read, so a change made meanwhile, or a second run, makes them do nothing.
 */
async function processTab(tab: Candidate, now: Date): Promise<"settle" | "warn" | null> {
  const step = autoSettleStep({ ...tab, ...(await getTabStanding(tab.id)) }, now);
  const unchanged = eq(events.lastActivityAt, tab.lastActivityAt);
  if (step === "settle") return (await settleEvent(tab.id, unchanged)) ? "settle" : null;
  if (step !== "warn" || tab.ownerId == null) return null;

  const warned = await db
    .update(events)
    .set({ settleWarnedAt: now })
    .where(
      and(
        eq(events.id, tab.id),
        eq(events.settled, false),
        unchanged,
        or(isNull(events.settleWarnedAt), lte(events.settleWarnedAt, events.lastActivityAt)),
      ),
    )
    .returning({ id: events.id });
  if (warned.length === 0) return null;
  await notify([
    { type: "tab_settling", recipientUserId: tab.ownerId, actorUserId: null, eventId: tab.id },
  ]);
  return "warn";
}

/**
 * The daily run: settles tabs nobody is using, and warns owners first when
 * balances are unpaid. Each tab stands alone, so one failure is logged and the
 * rest go on, and a run cut short is picked up by the next.
 */
export async function runAutoSettle(now = new Date()): Promise<AutoSettleCounts> {
  const counts: AutoSettleCounts = { settled: 0, warned: 0, failed: 0 };
  let page = await candidatesAfter(0, now);
  while (page.length > 0) {
    for (const tab of page) {
      try {
        const done = await processTab(tab, now);
        if (done === "settle") counts.settled += 1;
        if (done === "warn") counts.warned += 1;
      } catch (err) {
        counts.failed += 1;
        console.error(`[auto-settle] tab ${tab.id} failed`, err);
      }
    }
    page = await candidatesAfter(page[page.length - 1].id, now);
  }
  return counts;
}
