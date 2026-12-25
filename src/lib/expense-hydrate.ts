import type { ExpenseWithItems } from "@/lib/queries";
import { toFixedMoney } from "./format";
import {
  choose,
  EVERYONE,
  PROPORTIONAL,
  type SplitContext,
  type SplitRow,
  type SplitValue,
} from "./split-value";

type StoredShare = Pick<
  ExpenseWithItems["shares"][number],
  "participantId" | "groupId" | "lineItemId" | "weightType" | "weightValue" | "quantity"
>;

/**
 * Rebuild an editor split from the rows stored for one scope. The rows come
 * along as `stored`, so a split nobody touches is saved back unchanged.
 */
export function hydrateSplit(
  shares: StoredShare[],
  { peopleIds, currency }: SplitContext,
): SplitValue {
  const stored = shares
    .filter((s) => s.participantId != null || s.groupId != null)
    .map((s): SplitRow => ({
      ...(s.participantId != null && { participantId: s.participantId }),
      ...(s.groupId != null && { groupId: s.groupId }),
      weightType: s.weightType,
      weightValue: s.weightValue,
      ...(s.quantity != null && { quantity: s.quantity }),
    }));
  // Nobody assigned: the ledger splits it between everyone.
  if (stored.length === 0) return { ...EVERYONE, stored };

  const people = stored.filter((s) => s.participantId != null);
  const participantIds = people.map((s) => s.participantId!);
  const groupIds = [...new Set(stored.flatMap((s) => s.groupId ?? []))];
  const has = (type: SplitRow["weightType"]) => stored.some((s) => s.weightType === type);
  const valuesFrom = (text: (row: SplitRow) => string) =>
    Object.fromEntries(people.map((s) => [s.participantId!, text(s)]));

  // The picker sets one kind for the whole split and none with a group in it.
  if (
    (has("percent") && has("amount")) ||
    (groupIds.length > 0 && (has("percent") || has("amount")))
  ) {
    return { ...EVERYONE, who: "mixed", participantIds, groupIds, stored };
  }
  const chosen = { participantIds, groupIds };
  if (people.some((s) => s.quantity != null)) {
    const values = valuesFrom((s) => String(s.quantity ?? 0));
    return { ...choose({ ...chosen, kind: "units", values }, peopleIds), stored };
  }
  if (has("percent")) {
    const values = valuesFrom((s) => String(s.weightValue / 100));
    return { ...choose({ ...chosen, kind: "percent", values }, peopleIds), stored };
  }
  if (has("amount")) {
    const values = valuesFrom((s) =>
      s.weightType === "amount" ? toFixedMoney(s.weightValue, currency) : "",
    );
    return { ...choose({ ...chosen, kind: "amount", values }, peopleIds), stored };
  }
  return { ...choose({ ...chosen, kind: "equal", values: {} }, peopleIds), stored };
}

/** The splits of a stored receipt: its total or leftover, and each line's by id. */
export function hydrateReceiptSplits(
  { expense, items, shares }: Pick<ExpenseWithItems, "expense" | "items" | "shares">,
  context: SplitContext,
): { overall: SplitValue; lines: SplitValue[] } {
  const totalLevel = shares.filter((s) => s.lineItemId == null);
  return {
    overall:
      expense.splitMode === "itemized" && totalLevel.length === 0
        ? PROPORTIONAL
        : hydrateSplit(totalLevel, context),
    lines: items.map(({ item }) =>
      hydrateSplit(
        shares.filter((s) => s.lineItemId === item.id),
        context,
      ),
    ),
  };
}
