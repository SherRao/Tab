import { computeNetBalances, type LedgerPayment } from "./ledger";
import { groupMemberLookupFor, toLedgerExpenses } from "./ledger-input";
import type { ExpenseWithItems, GroupView } from "./queries";

export interface TabSummary {
  /** Sum of every receipt's total on the tab, in cents. */
  totalCents: number;
  /**
   * The viewer's net balance in cents: positive gets back, negative owes, zero
   * settled. Null when the viewer isn't a participant on the tab.
   */
  viewerNetCents: number | null;
}

/**
 * A tab's receipts total and the viewer's net balance, computed the way the
 * event page computes them: the viewer is the first participant linked to
 * their account, and the net comes from `computeNetBalances` over every
 * expense, group, and payment on the tab.
 */
export function summarizeTab({
  participants,
  expenses,
  groups,
  payments,
  viewerUserId,
}: {
  participants: { id: number; name: string; userId: number | null }[];
  expenses: ExpenseWithItems[];
  groups: GroupView[];
  payments: LedgerPayment[];
  viewerUserId: number;
}): TabSummary {
  const totalCents = expenses.reduce((sum, r) => sum + r.expense.totalCents, 0);
  const viewer = participants.find((p) => p.userId === viewerUserId);
  if (!viewer) return { totalCents, viewerNetCents: null };
  const nets = computeNetBalances(
    participants,
    toLedgerExpenses(expenses),
    groupMemberLookupFor(groups),
    payments,
  );
  return { totalCents, viewerNetCents: nets.get(viewer.id) ?? 0 };
}
