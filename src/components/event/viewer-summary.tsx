import { formatCents } from "@/lib/format";
import type { Transfer } from "@/lib/ledger";
import { fillPlural } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.viewerSummary;

export function ViewerSummary({
  viewer,
  viewerParticipantId,
  nets,
  transfers,
}: {
  viewer: { id: number } | null;
  viewerParticipantId: number | null;
  nets: Map<number, number>;
  transfers: Transfer[];
}) {
  if (!viewer) return null;

  if (viewerParticipantId == null) {
    return (
      <div className="paper-card p-4 font-mono text-sm text-stone-400">
        {copy.notInTab}
      </div>
    );
  }

  const net = nets.get(viewerParticipantId) ?? 0;

  if (net === 0) {
    return (
      <div className="paper-card p-4 font-mono text-sm text-stone-500">
        {copy.settled}
      </div>
    );
  }

  const count =
    net > 0
      ? transfers.filter((t) => t.toId === viewerParticipantId).length
      : transfers.filter((t) => t.fromId === viewerParticipantId).length;

  return (
    <div
      className={`paper-card p-4 font-mono text-sm font-semibold ${
        net > 0 ? "text-accent-strong" : "text-orange-600"
      }`}
    >
      {net > 0
        ? fillPlural(count, copy.getBack, { amount: formatCents(net) })
        : fillPlural(count, copy.owe, { amount: formatCents(-net) })}
    </div>
  );
}
