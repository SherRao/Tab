/** The event page's tabs, in order; the first is the default. */
export const EVENT_VIEWS = ["balances", "settle", "groups"] as const;

export type EventView = (typeof EVENT_VIEWS)[number];

/** The tab a `?view=` value names; Balances when it's missing or unknown. */
export function parseEventView(value: string | null): EventView {
  return EVENT_VIEWS.find((view) => view === value) ?? "balances";
}
