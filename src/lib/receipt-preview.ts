import { computeConsumption, type ExpenseSplit, type LedgerExpense } from "./ledger";
import type { ReadReceipt } from "./receipt-payload";

/**
 * What each person would bear of the receipt being edited, rounded the way the
 * tab will round it once saved: spare cents depend on the receipts entered
 * before it, so the draft goes through the whole tab's pass, in its own place
 * when it's an edit and last when it's new. Null while an amount or a share
 * can't be read.
 */
export function previewReceipt(
  { payload }: Pick<ReadReceipt, "payload">,
  {
    expenseId,
    people,
    expenses,
    membersOf,
  }: {
    /** Set when editing; its stored version is replaced. */
    expenseId?: number;
    people: { id: number; name: string }[];
    /** The tab's receipts, as `toLedgerExpenses` maps them. */
    expenses: LedgerExpense[];
    membersOf: (groupId: number) => number[];
  },
): ExpenseSplit | null {
  const amounts = [
    payload.taxCents,
    payload.tipCents,
    payload.totalCents,
    ...payload.items.map((item) => item.amountCents),
    ...payload.shares.map((share) => share.weightValue),
  ];
  if (amounts.some(Number.isNaN)) return null;

  // The ledger matches shares to lines by id. Stored ids are positive, so these can't clash.
  const lineId = (itemIndex: number) => -1 - itemIndex;
  const draft: LedgerExpense = {
    id: expenseId,
    payerId: 0, // Doesn't affect the split.
    taxCents: payload.taxCents,
    tipCents: payload.tipCents,
    totalCents: payload.totalCents,
    splitMode: payload.splitMode,
    lineItems: payload.items.map(({ name, amountCents }, i) => ({
      id: lineId(i),
      name,
      amountCents,
      participantIds: [],
    })),
    shares: payload.shares.map(({ itemIndex, ...share }) => ({
      ...share,
      lineItemId: itemIndex == null ? null : lineId(itemIndex),
    })),
  };
  const others = expenses.filter((expense) => expense.id !== expenseId);
  return computeConsumption(people, [...others, draft], membersOf).splits.at(-1)!;
}
