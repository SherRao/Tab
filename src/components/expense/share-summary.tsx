import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ErrorNote } from "@/components/ui/error-note";
import { expense } from "@/content/en/expense";
import { formatCents } from "@/lib/format";
import type { TabPerson } from "@/lib/tab-people";

const copy = expense.summary;

/**
 * What each person will be charged for the receipt being edited, with the
 * reason it can't be saved and the form's buttons (`children`). It stays in
 * view beside the form on wide screens and as a bar at the bottom on narrow
 * ones, where the names are left to screen readers.
 */
export function ShareSummary({
  people,
  sharesCents,
  totalCents,
  currency,
  note,
  issue,
  children,
}: {
  people: TabPerson[];
  /** Undefined while an amount can't be read. */
  sharesCents: Map<number, number> | undefined;
  totalCents: number;
  currency: string;
  note?: string;
  issue: string | null;
  children: ReactNode;
}) {
  return (
    <aside
      aria-label={copy.heading}
      className="receipt-card sticky bottom-0 z-10 mt-6 border-t border-dashed border-foreground/25 lg:top-4 lg:bottom-auto lg:mt-0 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:border-t-0"
    >
      <div className="px-4 pt-3 lg:px-5 lg:pt-5">
        <h2 className="label-mono sr-only text-stone-500 lg:not-sr-only">{copy.heading}</h2>
        <ul className="flex max-h-18 flex-wrap gap-x-3 gap-y-1.5 overflow-y-auto lg:mt-3 lg:block lg:max-h-none lg:space-y-2.5 lg:overflow-visible">
          {people.map((p) => (
            <li key={p.id} className="flex items-center gap-1.5 text-sm lg:items-baseline lg:gap-2">
              <Avatar source={p.avatar} size="sm" className="lg:self-center" />
              <span className="sr-only lg:not-sr-only lg:max-w-32 lg:truncate lg:font-medium">
                {p.name}
              </span>
              <span className="leader-dots hidden lg:block" />
              <span className="font-mono text-xs tabular-nums lg:text-sm">
                {sharesCents ? formatCents(sharesCents.get(p.id) ?? 0, currency) : copy.unknown}
              </span>
            </li>
          ))}
        </ul>
        <p className="receipt-print mt-2 flex justify-between border-t border-dashed border-foreground/20 pt-2 font-semibold lg:mt-3.5 lg:pt-2.5">
          <span>{copy.total}</span>
          <span className="tabular-nums">
            {sharesCents ? formatCents(totalCents, currency) : copy.unknown}
          </span>
        </p>
        {note && <p className="mt-3 hidden text-xs text-stone-500 lg:block">{note}</p>}
        {/* Always rendered, so screen readers announce the text when it changes. */}
        <div role="status">
          {issue && (
            <ErrorNote variant="form" className="mt-2 lg:mt-3">
              {issue}
            </ErrorNote>
          )}
        </div>
      </div>
      <div className="flex gap-3 px-4 pt-3 pb-4 lg:px-5 lg:pb-5">{children}</div>
    </aside>
  );
}
