import {
  computeConsumption,
  computeNetBalances,
  directTransfers,
  simplifyDebts,
  type LedgerExpense,
  type LedgerParticipant,
  type LedgerPayment,
  type Transfer,
} from "./ledger";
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
    splitMode: expense.splitMode,
    lineItems: items.map((i) => ({
      id: i.item.id,
      name: i.item.name,
      amountCents: i.item.amountCents,
      participantIds: i.participantIds,
    })),
    shares: shares.map((s) => ({
      participantId: s.participantId ?? undefined,
      groupId: s.groupId ?? undefined,
      lineItemId: s.lineItemId ?? undefined,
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

/**
 * The suggested transfers of a tab, in the mode its setting picks. The event
 * page and the ready notification share it, so both name the same people.
 */
export function tabTransfers({
  simplify,
  participants,
  expenses,
  groupMemberLookup,
  payments,
  consumption = computeConsumption(participants, expenses, groupMemberLookup),
  nets = computeNetBalances(participants, expenses, groupMemberLookup, payments, consumption),
}: {
  simplify: boolean;
  participants: LedgerParticipant[];
  expenses: LedgerExpense[];
  groupMemberLookup: (groupId: number) => number[];
  payments: LedgerPayment[];
  /** Pass the page's own to skip computing them twice. */
  consumption?: ReturnType<typeof computeConsumption>;
  nets?: Map<number, number>;
}): Transfer[] {
  return simplify
    ? simplifyDebts(nets)
    : directTransfers(participants, expenses, groupMemberLookup, payments, consumption);
}
