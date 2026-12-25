import type { WeightType } from "@/db/schema";

/**
 * Validation rules for `expense_shares`, shared by the expense editor (to block
 * Save with a message) and the save/update actions (to reject bad payloads).
 *
 * The rules mirror how `resolveShares` in `ledger.ts` spends a total, so the
 * editor never offers a split the server rejects, and the server never accepts
 * one the ledger would quietly reinterpret:
 *
 * - Fixed amounts come off the top and may not exceed the total.
 * - Whatever they leave is split among the percent or equal shares. Percents
 *   are a split of that remainder, so they must total exactly 100%.
 * - Percent and equal shares can't be mixed: the ledger weighs an equal share
 *   as a full 100%, so "Alice 50%, everyone else equal" would not mean what it
 *   says.
 * - With only fixed amounts, nobody takes a remainder, so they must add up to
 *   the total exactly.
 *
 * The amount being split is the whole receipt, one line, or the leftover of an
 * itemized receipt.
 *
 * Returns data, not copy; callers turn a problem into text.
 */

export interface TotalShare {
  weightType: WeightType;
  weightValue: number;
}

export type ShareProblem =
  | { kind: "amount_over"; sumCents: number; totalCents: number }
  | { kind: "amount_under"; sumCents: number; totalCents: number }
  | { kind: "percent_not_100"; sumBasisPoints: number; afterFixedAmounts: boolean }
  | { kind: "percent_mixed_with_equal" }
  | { kind: "no_weight" };

const FULL_PERCENT = 10000;

export function checkTotalShares(shares: TotalShare[], totalCents: number): ShareProblem | null {
  if (shares.length === 0) return null;
  const sumOf = (type: WeightType) =>
    shares.filter((s) => s.weightType === type).reduce((a, s) => a + s.weightValue, 0);
  const has = (type: WeightType) => shares.some((s) => s.weightType === type);

  const amountSum = sumOf("amount");
  if (amountSum > totalCents) {
    return { kind: "amount_over", sumCents: amountSum, totalCents };
  }
  if (has("percent") && has("equal")) {
    return { kind: "percent_mixed_with_equal" };
  }
  if (has("percent")) {
    const percentSum = sumOf("percent");
    if (percentSum !== FULL_PERCENT) {
      return {
        kind: "percent_not_100",
        sumBasisPoints: percentSum,
        afterFixedAmounts: has("amount"),
      };
    }
    return null;
  }
  if (!has("equal") && amountSum !== totalCents) {
    return { kind: "amount_under", sumCents: amountSum, totalCents };
  }
  return null;
}

/**
 * One line's shares. Rows with unit counts skip the percent total: their
 * weights are rounded (3333 × 3 = 9999) and the units may not all be assigned,
 * and the ledger reads them proportionally.
 */
export function checkLineShares(
  shares: (TotalShare & { quantity?: number })[],
  lineCents: number,
): ShareProblem | null {
  if (shares.length === 0) return null;
  if (!shares.some((s) => s.quantity != null)) {
    const problem = checkTotalShares(shares, lineCents);
    if (problem) return problem;
  } else if (new Set(shares.map((s) => s.weightType)).size > 1) {
    return { kind: "percent_mixed_with_equal" };
  }
  return shares.every((s) => s.weightValue === 0) ? { kind: "no_weight" } : null;
}

/**
 * The leftover's shares. They are kept while there is no leftover to split, so
 * fixed amounts are only compared with one that is above zero.
 */
export function checkLeftoverShares(
  shares: TotalShare[],
  leftoverCents: number,
): ShareProblem | null {
  const fixed = shares.reduce((a, s) => a + (s.weightType === "amount" ? s.weightValue : 0), 0);
  return checkTotalShares(shares, leftoverCents > 0 ? leftoverCents : fixed);
}

export interface PayloadShare extends TotalShare {
  participantId?: number;
  groupId?: number;
  itemIndex?: number;
  lineItemId?: number | null;
  quantity?: number;
}

/** What a payload's shares divide up. */
export interface ShareScope {
  totalCents: number;
  /** Each submitted line's amount, in order. */
  lineCents: number[];
  /** Total minus lines, tax, and tip; null on a receipt split as a whole. */
  leftoverCents: number | null;
}

/**
 * Server-side check of a whole share payload. Throws on the first problem.
 * Messages are assertions, not user copy.
 */
export function assertValidShares(
  shares: PayloadShare[],
  { totalCents, lineCents, leftoverCents }: ShareScope,
): void {
  const totalLevel: PayloadShare[] = [];
  const byItem = new Map<number, PayloadShare[]>();

  for (const s of shares) {
    if (!Number.isSafeInteger(s.weightValue) || s.weightValue < 0) {
      throw new Error("Share weight must be a non-negative whole number");
    }
    if ((s.participantId == null) === (s.groupId == null)) {
      throw new Error("Share must reference exactly one participant or group");
    }
    // Line items are (re)created by the action, so a client can only scope a
    // share to one by index. A raw id would point at some other expense's row.
    if (s.lineItemId != null) {
      throw new Error("Share must scope to a line item by itemIndex");
    }
    if (s.itemIndex == null) {
      totalLevel.push(s);
      continue;
    }
    if (!Number.isInteger(s.itemIndex) || s.itemIndex < 0 || s.itemIndex >= lineCents.length) {
      throw new Error("Share references a line item that is not in this expense");
    }
    const list = byItem.get(s.itemIndex) ?? [];
    list.push(s);
    byItem.set(s.itemIndex, list);
  }

  const assertOk = (problem: ShareProblem | null) => {
    if (problem) throw new Error(shareProblemAssertion(problem));
  };
  assertOk(
    leftoverCents == null
      ? checkTotalShares(totalLevel, totalCents)
      : checkLeftoverShares(totalLevel, leftoverCents),
  );
  for (const [itemIndex, itemShares] of byItem) {
    assertOk(checkLineShares(itemShares, lineCents[itemIndex]));
  }
}

function shareProblemAssertion(problem: ShareProblem): string {
  switch (problem.kind) {
    case "amount_over":
      return "Amount shares exceed the total";
    case "amount_under":
      return "Amount shares must sum to total";
    case "percent_not_100":
      return "Percent shares must sum to 100%";
    case "percent_mixed_with_equal":
      return "Percent shares cannot be mixed with equal shares";
    case "no_weight":
      return "Line item shares must carry some weight";
  }
}
