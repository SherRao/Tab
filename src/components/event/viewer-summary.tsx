import { formatCents } from "@/lib/format";
import type { ReactNode } from "react";
import type { Transfer } from "@/lib/ledger";
import { plural } from "@/content/format";
import { Fill } from "@/components/ui/fill";
import { event } from "@/content/en/event";

const copy = event.viewerSummary;

function SummaryCard({ children }: { children: ReactNode }) {
  return (
    <div className="paper-card p-4 sm:p-5">
      <p className="label-mono text-stone-500">{copy.heading}</p>
      <p className="mt-2 text-base text-foreground">{children}</p>
    </div>
  );
}

export function ViewerSummary({
  viewer,
  viewerParticipantId,
  nets,
  transfers,
  currency,
}: {
  viewer: { id: number } | null;
  viewerParticipantId: number | null;
  nets: Map<number, number>;
  transfers: Transfer[];
  currency: string;
}) {
  if (!viewer) return null;

  if (viewerParticipantId == null) {
    return <SummaryCard>{copy.notInTab}</SummaryCard>;
  }

  const net = nets.get(viewerParticipantId) ?? 0;

  if (net === 0) {
    return <SummaryCard>{copy.settled}</SummaryCard>;
  }

  const count =
    net > 0
      ? transfers.filter((t) => t.toId === viewerParticipantId).length
      : transfers.filter((t) => t.fromId === viewerParticipantId).length;

  return (
    <SummaryCard>
      <Fill
        template={plural(count, net > 0 ? copy.getBack : copy.owe)}
        values={{
          count,
          amount: (
            <span
              className={`font-mono font-semibold tabular-nums ${
                net > 0 ? "text-accent-strong" : "text-debit"
              }`}
            >
              {formatCents(Math.abs(net), currency)}
            </span>
          ),
        }}
      />
    </SummaryCard>
  );
}
