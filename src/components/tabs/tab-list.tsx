import Link from "next/link";
import { formatEventDates } from "@/lib/event-dates";
import { formatCents } from "@/lib/format";
import type { TabSummary } from "@/lib/tab-summary";
import { Fill } from "@/components/ui/fill";
import { StatusTag } from "@/components/ui/status-tag";
import { tabs } from "@/content/en/tabs";

const copy = tabs.row;

export interface TabListEvent {
  id: number;
  name: string;
  shareToken: string;
  createdAt: Date;
  startsOn: string | null;
  endsOn: string | null;
  currency: string;
  draft: boolean;
  settled: boolean;
}

function ViewerBalance({ netCents, currency }: { netCents: number; currency: string }) {
  if (netCents === 0) return <span>{copy.settled}</span>;
  return (
    <span>
      <Fill
        template={netCents > 0 ? copy.getBack : copy.owe}
        values={{
          amount: (
            <span
              className={`font-mono font-semibold tabular-nums ${
                netCents > 0 ? "text-accent-strong" : "text-debit"
              }`}
            >
              {formatCents(Math.abs(netCents), currency)}
            </span>
          ),
        }}
      />
    </span>
  );
}

/**
 * The `/tabs` list: each tab's name, date, receipts total, and the viewer's
 * balance on it (omitted when the viewer isn't a participant). On phones the
 * meta sits on its own line below the name.
 */
export function TabList({
  events,
  summaries,
}: {
  events: TabListEvent[];
  summaries: Map<number, TabSummary>;
}) {
  return (
    <ul className="divide-y divide-dashed divide-foreground/10">
      {events.map((event) => {
        const summary = summaries.get(event.id);
        return (
          <li key={event.id}>
            <Link
              href={`/e/${event.shareToken}`}
              className="group flex items-baseline gap-3 py-3.5"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                <span className="truncate font-medium transition-colors group-hover:text-accent-strong">
                  {event.name}
                </span>
                <span className="label-mono flex flex-wrap items-baseline gap-x-4 gap-y-1 text-stone-500 sm:shrink-0 sm:justify-end">
                  <StatusTag draft={event.draft} settled={event.settled} />
                  <span>
                    {formatEventDates(event, { withYear: false }) ??
                      event.createdAt.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                  </span>
                  {summary && (
                    <span className="tabular-nums">
                      <Fill
                        template={copy.total}
                        values={{ amount: formatCents(summary.totalCents, event.currency) }}
                      />
                    </span>
                  )}
                  {summary?.viewerNetCents != null && (
                    <ViewerBalance netCents={summary.viewerNetCents} currency={event.currency} />
                  )}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="label-mono inline-block shrink-0 text-stone-500 transition-transform group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
