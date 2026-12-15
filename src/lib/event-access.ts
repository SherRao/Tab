/**
 * Who may change what's on a tab (people, expenses, groups): the owner, and
 * anyone whose account is linked to a participant. Holding the link only lets
 * someone view and ask to claim a guest; a claim counts once it's approved.
 * Payments are narrower, see `payments-access.ts`.
 */
export function canEditEvent(
  viewerUserId: number,
  ownerUserId: number | null,
  participants: { userId: number | null }[],
): boolean {
  return viewerUserId === ownerUserId || participants.some((p) => p.userId === viewerUserId);
}
