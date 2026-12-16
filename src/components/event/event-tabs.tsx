"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { EVENT_VIEWS, parseEventView, type EventView } from "@/lib/event-view";
import { fillPlural } from "@/content/format";
import { event } from "@/content/en/event";

const copy = event.tabs;

const LABELS: Record<EventView, string> = {
  balances: event.balances.heading,
  settle: event.payments.heading,
  groups: event.groups.heading,
};

/**
 * Balances, Settle up, and Groups in one card, showing the one `?view=` names.
 * Switching only changes the URL, so it sends no request. The other sections
 * are unmounted, which closes any dialog they had open.
 */
export function EventTabs({
  settleCount,
  groupsCount,
  ...sections
}: Record<EventView, ReactNode> & {
  /** Suggested transfers; zero isn't shown. */
  settleCount: number;
  groupsCount: number;
}) {
  const selected = parseEventView(useSearchParams().get("view"));
  const counts = {
    balances: null,
    settle: { count: settleCount, spoken: copy.settleCount },
    groups: { count: groupsCount, spoken: copy.groupsCount },
  };

  return (
    <section className="paper-card mt-6 p-5 sm:p-6">
      <nav aria-label={copy.label} className="section-heading gap-2 pb-0 min-[360px]:gap-5">
        {EVENT_VIEWS.map((view) => {
          const counted = counts[view];
          const href = `?view=${view}`;
          return (
            <Link
              key={view}
              href={href}
              prefetch={false}
              aria-current={view === selected ? "page" : undefined}
              onNavigate={(e) => {
                e.preventDefault();
                if (view !== selected) window.history.pushState(null, "", href);
              }}
              className={`-mb-px border-b-2 pb-[7px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                view === selected
                  ? "border-accent text-foreground"
                  : "border-transparent text-stone-500 hover:text-foreground"
              }`}
            >
              {LABELS[view]}
              {counted != null && counted.count > 0 && (
                <>
                  {" "}
                  <span
                    aria-hidden="true"
                    className="font-mono text-xs text-stone-500 tabular-nums"
                  >
                    {counted.count}
                  </span>
                  <span className="sr-only">{fillPlural(counted.count, counted.spoken)}</span>
                </>
              )}
            </Link>
          );
        })}
      </nav>
      <h2 className="sr-only">{LABELS[selected]}</h2>
      <div key={selected} className="mt-4">
        {sections[selected]}
      </div>
    </section>
  );
}
