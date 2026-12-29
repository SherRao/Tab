import Link from "next/link";
import type { Spending, SpendingMonth, SpendingPart } from "@/lib/dashboard";
import { dashboardPath, type DashboardView } from "@/lib/dashboard-filter";
import { formatCents } from "@/lib/format";
import { IDENTICON_PALETTE } from "@/lib/identicon";
import { CurrencyGroups } from "@/components/dashboard/currency-groups";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { dashboard } from "@/content/en/dashboard";

const copy = dashboard.months;

/**
 * One color per legend entry, in its order. Neighbors were picked to stay
 * apart for color-blind readers too, so keep the order.
 */
const TAB_COLORS = [6, 13, 3, 10, 0].map((i) => IDENTICON_PALETTE[i].fg);
/** The neutral for "Other". */
const OTHER_COLOR = "var(--color-stone-400)";

const colorOf = (legendIndex: number | null) =>
  legendIndex == null ? OTHER_COLOR : TAB_COLORS[legendIndex];

/** "Dec 2026" for `2026-12`, in UTC so it can't slip to the month before. */
function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

function Swatch({ legendIndex }: { legendIndex: number | null }) {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 size-3 shrink-0 rounded-sm"
      style={{ background: colorOf(legendIndex) }}
    />
  );
}

/** Decorative, since every amount is printed beside it. */
function Bar({
  month,
  peakCents,
  split,
}: {
  month: SpendingMonth;
  peakCents: number;
  split: boolean;
}) {
  return (
    <span aria-hidden="true" className="block h-3">
      <span
        className="flex h-full min-w-1 gap-0.5 overflow-hidden rounded-r-sm"
        style={{ width: `${(month.cents / peakCents) * 100}%` }}
      >
        {split ? (
          month.parts.map(({ legendIndex, cents }) => (
            <span
              key={legendIndex ?? "other"}
              className="basis-0"
              style={{ flexGrow: cents, background: colorOf(legendIndex) }}
            />
          ))
        ) : (
          <span className="flex-1 bg-accent" />
        )}
      </span>
    </span>
  );
}

/** Spending per month in one currency, each bar scaled to the largest month. */
function Chart({ spending, split }: { spending: Spending; split: boolean }) {
  const { currency, months, legend, hasOther } = spending;
  const nameOf = ({ legendIndex }: Pick<SpendingPart, "legendIndex">) =>
    legendIndex == null ? copy.other : legend[legendIndex];
  const legendEntries = [
    ...legend.map((_, legendIndex) => ({ legendIndex })),
    ...(hasOther ? [{ legendIndex: null }] : []),
  ];
  const peakCents = Math.max(...months.map((month) => month.cents));

  return (
    <>
      {split && (
        <ul aria-label={copy.legend} className="mb-4 flex flex-wrap gap-x-4 gap-y-2">
          {legendEntries.map((entry) => (
            <li key={entry.legendIndex ?? "other"} className="flex min-w-0 gap-1.5 text-xs">
              <Swatch legendIndex={entry.legendIndex} />
              <span className="min-w-0 break-words">{nameOf(entry)}</span>
            </li>
          ))}
        </ul>
      )}
      {/* Rows share the list's columns, so every bar starts and ends in line. */}
      <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-3">
        {months.map((month) => (
          <li
            key={month.month}
            className="col-span-3 grid grid-cols-subgrid items-center gap-y-1.5"
          >
            <span className="label-mono text-stone-600">{monthLabel(month.month)}</span>
            <Bar month={month} peakCents={peakCents} split={split} />
            <span className="text-right font-mono text-sm font-semibold tabular-nums">
              {formatCents(month.cents, currency)}
            </span>
            {split && (
              <ul className="col-span-3 mb-1 space-y-1">
                {month.parts.map((part) => (
                  <li key={part.legendIndex ?? "other"} className="flex gap-1.5 text-xs">
                    <Swatch legendIndex={part.legendIndex} />
                    <span className="min-w-0 flex-1 break-words text-stone-600">
                      {nameOf(part)}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatCents(part.cents, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** The viewer's own spending per calendar month, optionally split by tab. */
export function MonthlySpending({ spending, view }: { spending: Spending[]; view: DashboardView }) {
  const { filter, splitByTab } = view;
  return (
    <SectionCard heading={copy.heading}>
      <p className="text-sm text-stone-500">{copy.hint}</p>
      {spending.length === 0 ? (
        <EmptyState message={copy.empty} />
      ) : (
        <>
          <Link
            href={dashboardPath({ filter, splitByTab: !splitByTab })}
            scroll={false}
            prefetch={false}
            className="btn-ghost btn-sm mt-3 mb-5"
          >
            {splitByTab ? copy.unsplit : copy.split}
          </Link>
          <CurrencyGroups groups={spending}>
            {(group) => <Chart spending={group} split={splitByTab} />}
          </CurrencyGroups>
        </>
      )}
    </SectionCard>
  );
}
