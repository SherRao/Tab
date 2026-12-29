import type { NetPosition as Position } from "@/lib/dashboard";
import { formatCents } from "@/lib/format";
import { CurrencyGroups } from "@/components/dashboard/currency-groups";
import { SectionCard } from "@/components/ui/section-card";
import { dashboard } from "@/content/en/dashboard";

const copy = dashboard.net;

function Total({ label, amount, tone }: { label: string; amount: string; tone: string }) {
  return (
    <div className="min-w-0">
      <dt className="label-mono text-stone-500">{label}</dt>
      <dd
        className={`mt-1 font-mono text-xl font-semibold break-words sm:text-3xl tabular-nums ${tone}`}
      >
        {amount}
      </dd>
    </div>
  );
}

/** What the viewer is owed and owes on all their tabs, per currency, whatever the filter. */
export function NetPosition({ positions }: { positions: Position[] }) {
  return (
    <SectionCard heading={copy.heading}>
      <p className="mb-4 text-sm text-stone-500">{copy.hint}</p>
      {positions.length === 0 ? (
        <p className="font-medium">{copy.settledUp}</p>
      ) : (
        <CurrencyGroups groups={positions}>
          {({ currency, owedToViewerCents, viewerOwesCents }) => (
            <dl className="grid grid-cols-2 gap-4">
              <Total
                label={copy.owed}
                amount={formatCents(owedToViewerCents, currency)}
                tone={owedToViewerCents > 0 ? "text-accent-strong" : "text-stone-500"}
              />
              <Total
                label={copy.owe}
                amount={formatCents(viewerOwesCents, currency)}
                tone={viewerOwesCents > 0 ? "text-debit" : "text-stone-500"}
              />
            </dl>
          )}
        </CurrencyGroups>
      )}
    </SectionCard>
  );
}
