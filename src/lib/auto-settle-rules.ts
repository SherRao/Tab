import type { TabStanding } from "./tab-summary";

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Days a tab stays unchanged before it settles itself once everyone is even. */
export const EVEN_DAYS = 7;
/** The same for any other tab: unpaid, or with no receipts. */
export const IDLE_DAYS = 30;
/** The least notice an owner gets before unpaid balances lock. */
export const NOTICE_DAYS = 3;

export interface AutoSettleState extends TabStanding {
  ownerId: number | null;
  lastActivityAt: Date;
  settleWarnedAt: Date | null;
}

/**
 * What a daily run does with an open tab: settle it, warn its owner first
 * because balances are unpaid, or nothing yet. A warning older than the last
 * change doesn't count. A tab with no owner stays open, since nobody could
 * reopen it.
 */
export function autoSettleStep(tab: AutoSettleState, now: Date): "settle" | "warn" | null {
  if (tab.ownerId == null) return null;
  const daysSince = (at: Date) => (now.getTime() - at.getTime()) / DAY_MS;
  const idleDays = daysSince(tab.lastActivityAt);
  if (!tab.hasUnpaid) {
    return idleDays >= (tab.hasReceipts ? EVEN_DAYS : IDLE_DAYS) ? "settle" : null;
  }
  const { settleWarnedAt } = tab;
  if (settleWarnedAt == null || settleWarnedAt <= tab.lastActivityAt) {
    return idleDays >= IDLE_DAYS - NOTICE_DAYS ? "warn" : null;
  }
  return idleDays >= IDLE_DAYS && daysSince(settleWarnedAt) >= NOTICE_DAYS ? "settle" : null;
}
