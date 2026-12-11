import type { LedgerExpense } from "./ledger";
import type { ExpenseWithItems, GroupView } from "./queries";

/**
 * Map stored expenses (from `getExpenses`) to the ledger's input shape. The
 * event page and the `/tabs` list both go through this so they net the same
 * numbers.
 */
export function toLedgerExpenses(rows: ExpenseWithItems[]): LedgerExpense[] {
  return rows.map(({ expense, items, shares }) => ({
    id: expense.id,
    payerId: expense.payerId,
    description: expense.description ?? undefined,
    taxCents: expense.taxCents,
    tipCents: expense.tipCents,
    totalCents: expense.totalCents,
    splitMode: expense.splitMode as "itemized" | "even",
    lineItems: items.map((i) => ({
      id: i.item.id,
      name: i.item.name,
      amountCents: i.item.amountCents,
      participantIds: i.participantIds,
    })),
    shares: shares.map((s) => ({
      participantId: s.participantId != null ? s.participantId : undefined,
      groupId: s.groupId != null ? s.groupId : undefined,
      lineItemId: s.lineItemId != null ? s.lineItemId : undefined,
      weightType: s.weightType,
      weightValue: s.weightValue,
    })),
  }));
}

/** The live group-member lookup the ledger uses to resolve `groupId` shares. */
export function groupMemberLookupFor(groups: GroupView[]): (groupId: number) => number[] {
  const byId = new Map(groups.map((g) => [g.id, g.memberIds]));
  return (groupId: number) => byId.get(groupId) ?? [];
}
