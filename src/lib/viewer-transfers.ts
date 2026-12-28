import type { Transfer } from "@/lib/ledger";

/** The suggested transfers one participant is part of, split by direction. */
export function viewerTransfers(
  transfers: Transfer[],
  participantId: number,
): { outgoing: Transfer[]; incoming: Transfer[] } {
  return {
    outgoing: transfers.filter((t) => t.fromId === participantId),
    incoming: transfers.filter((t) => t.toId === participantId),
  };
}

/**
 * The participants whose payment handles the viewer may see: only those the
 * viewer has a suggested transfer to. Nobody on a draft, which suggests no
 * payments, and nobody for a viewer who isn't on the tab.
 */
export function payableRecipientIds(
  transfers: Transfer[],
  viewerParticipantId: number | null,
  draft: boolean,
): number[] {
  if (viewerParticipantId == null || draft) return [];
  return viewerTransfers(transfers, viewerParticipantId).outgoing.map((t) => t.toId);
}

/**
 * Whether any suggested transfer pays the viewer. Never on a draft, which
 * suggests no payments, or for a viewer who isn't on the tab.
 */
export function isViewerPaid(
  transfers: Transfer[],
  viewerParticipantId: number | null,
  draft: boolean,
): boolean {
  if (viewerParticipantId == null || draft) return false;
  return viewerTransfers(transfers, viewerParticipantId).incoming.length > 0;
}
