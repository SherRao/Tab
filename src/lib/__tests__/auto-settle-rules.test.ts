import { describe, expect, it } from "vitest";
import { autoSettleStep, DAY_MS, type AutoSettleState } from "../auto-settle-rules";

const now = new Date("2026-12-28T15:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
const almost = (days: number) => new Date(daysAgo(days).getTime() + 1);

const EVEN = { hasReceipts: true, hasUnpaid: false };
const UNPAID = { hasReceipts: true, hasUnpaid: true };
const EMPTY = { hasReceipts: false, hasUnpaid: false };

const step = (tab: Partial<AutoSettleState>) =>
  autoSettleStep(
    { ownerId: 1, lastActivityAt: daysAgo(0), settleWarnedAt: null, ...EVEN, ...tab },
    now,
  );

describe("autoSettleStep", () => {
  it("settles an even tab after 7 days, with no warning", () => {
    expect(step({ lastActivityAt: almost(7) })).toBeNull();
    expect(step({ lastActivityAt: daysAgo(7) })).toBe("settle");
  });

  it("settles a tab with no receipts after 30 days, with no warning", () => {
    expect(step({ ...EMPTY, lastActivityAt: almost(30) })).toBeNull();
    expect(step({ ...EMPTY, lastActivityAt: daysAgo(30) })).toBe("settle");
  });

  it("warns about unpaid balances after 27 days, and not again", () => {
    expect(step({ ...UNPAID, lastActivityAt: almost(27) })).toBeNull();
    expect(step({ ...UNPAID, lastActivityAt: daysAgo(27) })).toBe("warn");
    expect(step({ ...UNPAID, lastActivityAt: daysAgo(28), settleWarnedAt: daysAgo(1) })).toBeNull();
  });

  it("settles unpaid balances at 30 days and at least 3 after the warning", () => {
    const warned = (idle: Date, at: Date) =>
      step({ ...UNPAID, lastActivityAt: idle, settleWarnedAt: at });
    expect(warned(daysAgo(30), daysAgo(3))).toBe("settle");
    expect(warned(almost(30), daysAgo(3))).toBeNull();
    // Already stale when first seen, so only the notice holds it back.
    expect(warned(daysAgo(60), almost(3))).toBeNull();
    expect(warned(daysAgo(60), daysAgo(3))).toBe("settle");
  });

  it("never settles unpaid balances without a warning, however old", () => {
    expect(step({ ...UNPAID, lastActivityAt: daysAgo(400) })).toBe("warn");
  });

  it("forgets a warning once the tab changes, and warns again 27 days later", () => {
    const changedAfter = (idle: number) =>
      step({ ...UNPAID, lastActivityAt: daysAgo(idle), settleWarnedAt: daysAgo(idle + 1) });
    expect(changedAfter(26)).toBeNull();
    expect(changedAfter(27)).toBe("warn");
    expect(changedAfter(40)).toBe("warn");
  });

  it("leaves a tab with no owner open", () => {
    expect(step({ ownerId: null, lastActivityAt: daysAgo(400) })).toBeNull();
    expect(step({ ownerId: null, ...UNPAID, lastActivityAt: daysAgo(400) })).toBeNull();
  });
});
