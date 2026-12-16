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
