/**
 * Item-level `expense_shares` for a "By items" expense: the one record of who
 * had each line item and, on per-unit lines, how many units each person had.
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

export function buildItemShares(items: ItemSplitInput[]): ItemShare[] {
  const result: ItemShare[] = [];
  items.forEach((item, itemIndex) => {
    const groupIds = item.groupIds ?? [];
    if (item.participantIds.length === 0 && groupIds.length === 0) return;
    const assignedQty = item.participantIds.reduce(
      (sum, pid) => sum + (item.participantQuantities[pid] || 0),
      0,
    );
    if (groupIds.length === 0 && item.quantity > 0 && assignedQty > 0) {
      for (const pid of item.participantIds) {
        const units = item.participantQuantities[pid] || 0;
        result.push({
          participantId: pid,
          itemIndex,
          weightType: "percent",
          weightValue: Math.round((units / item.quantity) * 10000),
          quantity: units,
        });
      }
    } else {
      for (const pid of item.participantIds) {
        result.push({ participantId: pid, itemIndex, weightType: "equal", weightValue: 10000 });
      }
      for (const groupId of groupIds) {
        result.push({ groupId, itemIndex, weightType: "equal", weightValue: 10000 });
      }
    }
  });
  return result;
}
