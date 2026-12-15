import type { ExpenseWithItems } from "@/lib/queries";
import type { TotalShare } from "@/lib/share-rules";

export interface EditorShare extends TotalShare {
  participantId: number;
}

/**
 * Rebuild the editor's whole-expense share state from stored `expense_shares`.
 *
 * Only total-level rows (no `lineItemId`) that name a participant belong here.
 * Group rows load through `hydrateSelectedGroupIds`, and line-item rows come
 * back as each item's assignees and units (`getExpenses`).
 */
export function hydrateTotalShares(shares: ExpenseWithItems["shares"]): EditorShare[] {
  return shares
    .filter((s) => s.lineItemId == null && s.participantId != null)
    .map((s) => ({
      participantId: s.participantId as number,
      weightType: s.weightType,
      weightValue: s.weightValue,
    }));
}

/** Group ids selected on a whole-expense (`even`) split, for editor hydration. */
export function hydrateSelectedGroupIds(shares: ExpenseWithItems["shares"]): number[] {
  return [
    ...new Set(
      shares
        .filter((s) => s.lineItemId == null && s.groupId != null)
        .map((s) => s.groupId as number),
    ),
  ];
}
