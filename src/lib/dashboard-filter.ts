import { isCalendarDay } from "./event-dates";

/** The recent-tab counts the dashboard offers. */
export const RECENT_COUNTS = [5, 10] as const;

export type RecentCount = (typeof RECENT_COUNTS)[number];

/** What the dashboard's sections cover: always exactly one of these. */
export type DashboardFilter =
  | { kind: "all" }
  | { kind: "last"; count: RecentCount }
  /** Both days (`YYYY-MM-DD`) are included; a null end is open. */
  | { kind: "range"; from: string | null; to: string | null }
  /** A rejected range, with the text as it was submitted. */
  | { kind: "invalid"; reason: "invalid_day" | "reversed"; from: string; to: string };

/** Everything the dashboard's address says: the filter, and the chart's split. */
export interface DashboardView {
  filter: DashboardFilter;
  splitByTab: boolean;
}

type Params = Record<string, string | string[] | undefined>;

/** A parameter's trimmed text; a repeated one uses its first value. */
function first(value: string | string[] | undefined): string {
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

function parseFilter(params: Params): DashboardFilter {
  const from = first(params.from);
  const to = first(params.to);
  // A range wins over a tab count, so a typed range is never silently ignored.
  if (from || to) {
    if ([from, to].some((day) => day && !isCalendarDay(day))) {
      return { kind: "invalid", reason: "invalid_day", from, to };
    }
    // `YYYY-MM-DD` strings compare in calendar order.
    if (from && to && to < from) return { kind: "invalid", reason: "reversed", from, to };
    return { kind: "range", from: from || null, to: to || null };
  }
  const last = first(params.last);
  const count = RECENT_COUNTS.find((n) => String(n) === last);
  return count ? { kind: "last", count } : { kind: "all" };
}

/** Read `/dashboard`'s search parameters. Anything unknown means the default. */
export function parseDashboardView(params: Params): DashboardView {
  return { filter: parseFilter(params), splitByTab: first(params.split) === "tab" };
}

/** The dashboard's address for a view; `parseDashboardView` reads it back. */
export function dashboardPath({ filter, splitByTab }: DashboardView): string {
  const query = new URLSearchParams();
  if (filter.kind === "last") query.set("last", String(filter.count));
  if (filter.kind === "range" || filter.kind === "invalid") {
    if (filter.from) query.set("from", filter.from);
    if (filter.to) query.set("to", filter.to);
  }
  if (splitByTab) query.set("split", "tab");
  return query.size > 0 ? `/dashboard?${query}` : "/dashboard";
}
