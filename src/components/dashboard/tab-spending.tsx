import Link from "next/link";
import type { Spending } from "@/lib/dashboard";
import { formatCents } from "@/lib/format";
import { CurrencyGroups } from "@/components/dashboard/currency-groups";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusTag } from "@/components/ui/status-tag";
import { dashboard } from "@/content/en/dashboard";

const copy = dashboard.tabs;

/** The viewer's own share of each tab, most recent tab first. */
export function TabSpending({ spending }: { spending: Spending[] }) {
  return (
    <SectionCard heading={copy.heading}>
      <p className="mb-4 text-sm text-stone-500">{copy.hint}</p>
      {spending.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <CurrencyGroups groups={spending}>
          {({ currency, tabs }) => (
            <ul className="divide-y divide-dashed divide-foreground/10">
              {tabs.map((tab) => (
                <li key={tab.shareToken}>
                  <Link
                    href={`/e/${tab.shareToken}`}
                    className="group flex items-baseline gap-3 py-2.5 text-sm"
                  >
                    <span className="min-w-0 font-medium break-words transition-colors group-hover:text-accent-strong">
                      {tab.name}
                    </span>
                    <StatusTag draft={tab.draft} settled={tab.settled} />
                    <span className="ml-auto shrink-0 font-mono tabular-nums">
                      {formatCents(tab.cents, currency)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CurrencyGroups>
      )}
    </SectionCard>
  );
}
