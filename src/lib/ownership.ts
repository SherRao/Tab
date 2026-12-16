/**
 * Who can receive a tab's ownership: a participant linked to a signed-in
 * account other than the current owner. Guests and invited participants have
 * no account, so they can't own a tab.
 */
export function isTransferCandidate<T extends { userId: number | null }>(
  participant: T,
  ownerId: number | null,
): participant is T & { userId: number } {
  return participant.userId != null && participant.userId !== ownerId;
}

/** The participants the owner may hand the tab to, in their given order. */
export function transferCandidates<T extends { userId: number | null }>(
  participants: T[],
  ownerId: number | null,
): T[] {
  return participants.filter((p) => isTransferCandidate(p, ownerId));
}
