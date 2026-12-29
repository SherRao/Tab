import Link from "next/link";
import type { Spending, SpendingTab } from "@/lib/dashboard";
import { formatEventDates } from "@/lib/event-dates";
import { formatCents } from "@/lib/format";
import { CurrencyGroups } from "@/components/dashboard/currency-groups";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusTag } from "@/components/ui/status-tag";
import { dashboard } from "@/content/en/dashboard";

const copy = dashboard.tabs;

/** The tab's date as `/tabs` shows it: its own, or else the day it was made. */
function dateLabel(tab: SpendingTab): string {
  return (
    formatEventDates(tab, { withYear: false }) ??
    tab.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
  );
}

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
                    className="group flex items-baseline gap-3 py-3 text-sm"
                  >
                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="max-w-full font-medium break-words transition-colors group-hover:text-accent-strong">
                        {tab.name}
                      </span>
                      <span className="label-mono text-stone-500">{dateLabel(tab)}</span>
                      <StatusTag draft={tab.draft} settled={tab.settled} />
                    </span>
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
