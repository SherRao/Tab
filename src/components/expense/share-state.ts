/** The editor's whole-expense ("As a total") share state and the rows it saves. */

import type { ShareConfig } from "./total-shares-panel";

export const EQUAL_WEIGHT = { weightType: "equal", weightValue: 10000 } as const;

/** One share per selected person, keeping the weight they already had. */
export function sharesForSelection(shares: ShareConfig[], selectedIds: number[]): ShareConfig[] {
  return selectedIds.map(
    (participantId) =>
      shares.find((s) => s.participantId === participantId) ?? { participantId, ...EQUAL_WEIGHT },
  );
}

/**
 * Group split: an equal share for each selected group (live members) plus any
 * individuals picked outside those groups, so nobody is counted twice.
 */
export function groupSplitShares(
  groupIds: number[],
  participantIds: number[],
  groupMemberIds: Set<number>,
) {
  return [
    ...groupIds.map((groupId) => ({ groupId, lineItemId: null, ...EQUAL_WEIGHT })),
    ...participantIds
      .filter((id) => !groupMemberIds.has(id))
      .map((participantId) => ({ participantId, lineItemId: null, ...EQUAL_WEIGHT })),
  ];
}
