import { formatCents } from "@/lib/format";
import type { ReactNode } from "react";
import type { Transfer } from "@/lib/ledger";
import { fillPlural } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.viewerSummary;

const TONES = {
  positive: { text: "text-accent-strong", dot: "bg-accent" },
  negative: { text: "text-orange-700", dot: "bg-orange-500" },
  neutral: { text: "text-stone-600", dot: "bg-stone-300" },
} as const;

function SummaryCard({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  const styles = TONES[tone];
  return (
    <div className="paper-card p-4 sm:p-5">
      <p className="label-mono text-stone-500">{copy.heading}</p>
      <p className={`mt-2 flex items-start gap-2.5 font-mono text-sm font-semibold ${styles.text}`}>
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${styles.dot}`} />
        <span>{children}</span>
      </p>
    </div>
  );
}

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
    return <SummaryCard tone="neutral">{copy.notInTab}</SummaryCard>;
  }

  const net = nets.get(viewerParticipantId) ?? 0;

  if (net === 0) {
    return <SummaryCard tone="neutral">{copy.settled}</SummaryCard>;
  }

  const count =
    net > 0
      ? transfers.filter((t) => t.toId === viewerParticipantId).length
      : transfers.filter((t) => t.fromId === viewerParticipantId).length;

  return (
    <SummaryCard tone={net > 0 ? "positive" : "negative"}>
      {net > 0
        ? fillPlural(count, copy.getBack, { amount: formatCents(net) })
        : fillPlural(count, copy.owe, { amount: formatCents(-net) })}
    </SummaryCard>
  );
}
