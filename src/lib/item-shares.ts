/**
 * Item-level `expense_shares` derived from a line's assignees and units, for
 * callers that send no shares, and the one rule turning units into weights.
 *
 * A line with a quantity whose assignees' units sum above zero splits by
 * units: each assignee gets a percent weight of `units / quantity` (basis
 * points, rounded) and keeps their unit count. Any other assigned line splits
 * equally between its assignees, with no units. A line assigned to a group
 * also splits equally, by the group's live members, and takes no units.
 * Unassigned lines emit nothing.
 *
 * `drizzle/0012_backfill_item_shares.sql` applied the same rule once to
 * legacy rows when `line_item_shares` was retired.
 */

export interface ItemSplitInput {
  participantIds: number[];
  /** Groups the line is assigned to; their live members share it equally. */
  groupIds?: number[];
  /** Units on the line; 0 when the line has no quantity. */
  quantity: number;
  participantQuantities: Record<number, number>;
}

export interface ItemShare {
  participantId?: number;
  groupId?: number;
  /** Index into the submitted items. */
  itemIndex: number;
  weightType: "equal" | "percent";
  weightValue: number;
  /** Units this participant had; only set on per-unit lines. */
  quantity?: number;
}

/**
 * The rows of a line split by units, or null when it isn't one: it has no
 * quantity, or nobody has any units yet.
 */
export function unitShares(
  participantIds: number[],
  units: Record<number, number>,
  quantity: number,
):
  | { participantId: number; weightType: "percent"; weightValue: number; quantity: number }[]
  | null {
  const assigned = participantIds.reduce((sum, pid) => sum + (units[pid] || 0), 0);
  if (quantity <= 0 || assigned <= 0) return null;
  return participantIds.map((participantId) => {
    const had = units[participantId] || 0;
    return {
      participantId,
      weightType: "percent",
      weightValue: Math.round((had / quantity) * 10000),
      quantity: had,
    };
  });
}

export function buildItemShares(items: ItemSplitInput[]): ItemShare[] {
  return items.flatMap((item, itemIndex): ItemShare[] => {
    const groupIds = item.groupIds ?? [];
    const byUnits =
      groupIds.length === 0 &&
      unitShares(item.participantIds, item.participantQuantities, item.quantity);
    if (byUnits) return byUnits.map((share) => ({ ...share, itemIndex }));
    const equal = { itemIndex, weightType: "equal", weightValue: 10000 } as const;
    return [
      ...item.participantIds.map((participantId) => ({ participantId, ...equal })),
      ...groupIds.map((groupId) => ({ groupId, ...equal })),
    ];
  });
}
