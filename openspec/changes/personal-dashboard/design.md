# Design

## Context

See proposal.md for motivation and the specs for behavior. What shapes the approach:

- `getTabSummaries` in `src/lib/queries.ts` already loads many tabs' ledger inputs in a fixed number of queries (`getExpensesForEvents`, `getGroupsForEvents`, `getPaymentsForEvents`, and a participants select), then hands them to the pure `summarizeTab` in `src/lib/tab-summary.ts`.
- `computeConsumption` in `src/lib/ledger.ts` rounds a whole tab in one pass and returns each receipt's split in `splits[].consumedCents`. AGENTS.md forbids splitting a receipt on its own.
- `getParticipatingEvents(userId)` returns exactly the tabs where the account is linked, with dates, currency, `draft`, and `settled`. The unique index on (`event_id`, `user_id`) means one participant per account per tab.

## Goals / Non-Goals

**Goals:**

- Figures that match each event page to the cent under any filter.
- A query count that doesn't grow with the number of tabs.
- No client JavaScript of its own; it works from the URL alone.

**Non-Goals:**

- Caching or stored totals. Figures are computed on each load.
- Paging the payment history.

## Decisions

### Load everything, compute per tab, then filter

A new read in `queries.ts`, `getDashboardTabs(userId)`, calls `getParticipatingEvents`, then the three batched loaders and one participants select joined to `users` for display name and picture. It takes only the session user's id.

A new pure module, `src/lib/dashboard.ts`, runs `computeConsumption` once per tab over all its receipts, passes that result to `computeNetBalances`, and only then applies the filter to the per-receipt shares and payments. Input goes through `toLedgerExpenses` and `groupMemberLookupFor`.

*Alternative:* filter in SQL. Rejected: removing receipts before the pass changes who gets each spare cent, and the net position needs every tab anyway.

### Two pure modules

- `src/lib/dashboard-filter.ts` parses the URL into one of `all`, `last` (5 or 10), `range` (nullable ends), or `invalid` (with a reason code and the submitted text), and builds the links back. It reuses `isCalendarDay` from `event-dates.ts`; `parseEventDates` doesn't fit, since it refuses an open start and a one-day range.
- `src/lib/dashboard.ts` takes the loaded tabs, the viewer's id, and a filter, and returns plain data per currency. No copy and no React.

Both keep `YYYY-MM-DD` strings, which compare in calendar order. A timestamp's day is its UTC ISO date.

### URL shape

`/dashboard?last=5`, `?last=10`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD`, with `split=tab` for the chart. Links and the form always write one filter and carry `split` along. If someone types both, a non-empty `from` or `to` wins, so a range is never silently ignored. A repeated parameter uses its first value. The range is a plain GET form with two date inputs, so the server does all validation. An error code is derived from the values, not put in the URL.

*Alternative:* client state, as on the event page's tabs. Rejected: the figures are computed on the server.

### Merging people

A person's key is their account when `participants.userId` is set, else that participant row. The key never uses `invitedUserId`, email, or name. Account ids and participant ids stay on the server; components get a name, an `AvatarSource` from `resolveAvatar`, and a tab name for unlinked people. Two accounts with the same display name stay two rows, told apart by picture.

### Bars in CSS

The chart is a list with one row per month: label, bar, and amount, scaled to the largest month in that currency. Rows fit a phone and make the text available without extra markup. The bars are `aria-hidden`, as in `src/components/event/net-bar.tsx`. Months without spending are left out because a purchase date can be any day, so one mistyped year would otherwise add hundreds of empty rows.

With the split on, a bar holds one segment per tab, and the amounts are listed as text under the month. The five colors are fixed, well-separated entries of `IDENTICON_PALETTE` (`src/lib/identicon.ts`), assigned by rank, with a neutral for "Other". Equal amounts rank the more recent tab first. Segments have a gap between them, and the legend names each color.

*Alternative:* a chart library. Rejected: a new dependency and client code for simple bars.

### Page and reuse

`src/app/(app)/dashboard/page.tsx` calls `requireSession("/dashboard")`, reads `searchParams`, loads, computes, and composes. Sections live in a new `src/components/dashboard/` folder and reuse `AppFrame`, `SectionCard`, `EmptyState`, `ErrorNote`, `Avatar`, `StatusTag`, `Fill`, and `formatCents`. Payment days use `formatTimestampDay` with `SERVER_TIME_ZONE`, so the day shown is the day filtered on.

### Access and schema

No schema change and no migration. No change to who can read or write anything: the page is a read limited to the session user's linked tabs. No action or API route is added. Full tab data stays in server components, and only the viewer's own figures are rendered.

## Risks / Trade-offs

- [Every load reads and nets all the viewer's tabs] → The query count is fixed, and `/tabs` already does the same work. Revisit with caching if it gets slow.
- [A payment's day here (UTC) can differ by one from the event page, which uses the browser's time zone] → Accepted, so the list agrees with the date filter.
- [Changing a receipt's date moves its spending to another month] → Intended: it follows the purchase date.
- [Spending includes drafts but the net position doesn't, so the two don't reconcile] → The page's copy says what each one covers.
- [Tab colors change with the filter, since rank does] → The legend is always next to the chart.

## Migration Plan

Nothing to migrate. Rolling back is reverting the change.
