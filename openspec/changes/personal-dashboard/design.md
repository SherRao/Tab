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

A new read in `queries.ts`, `getDashboardTabs(userId)`, calls `getParticipatingEvents`, then the three batched loaders and one participants select ordered by id. That select LEFT JOINs `users` for display name, username, and picture, so guests and invitees stay in. The order matters because spare cents go by participant order on a tie, and `getTabSummaries` and the event page use the same one. It takes only the session user's id.

A new pure module, `src/lib/dashboard.ts`, runs `computeConsumption` once per tab over all its receipts, passes that result to `computeNetBalances`, and only then applies the filter to the per-receipt shares and payments. Input goes through `toLedgerExpenses` and `groupMemberLookupFor`.

*Alternative:* filter in SQL. Rejected: removing receipts before the pass changes who gets each spare cent, and the net position needs every tab anyway.

### Two pure modules

- `src/lib/dashboard-filter.ts` parses the URL into one of `all`, `last` (5 or 10), `range` (nullable ends), or `invalid` (with a reason code and the submitted text), and builds the links back. It reuses `isCalendarDay` from `event-dates.ts`; `parseEventDates` doesn't fit, since it refuses an open start and a one-day range.
- `src/lib/dashboard.ts` takes the loaded tabs, the viewer's id and default currency (`user.currency` from the session), and a filter, and returns plain data per currency, already ordered. No copy and no React. An invalid filter returns the net position only.

Both keep `YYYY-MM-DD` strings, which compare in calendar order. A timestamp's day is its UTC ISO date. A month is a `YYYY-MM` key, and its label is formatted in UTC so it can't slip to the month before.

### URL shape

`/dashboard?last=5`, `?last=10`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD`, with `split=tab` for the chart. Links and the form always write one filter and carry `split` along. If someone types both, a non-empty `from` or `to` wins, so a range is never silently ignored. A repeated parameter uses its first value, and any `split` other than `tab` means off. The range is a plain GET form with two date inputs and a hidden `split` input when it's on, so the server does all validation. An error code is derived from the values, not put in the URL.

The form is keyed on the whole filter: `from`, `to`, and `last`. Its inputs are uncontrolled, so without the key a client navigation to another filter would leave the old dates showing. `last` is in the key because dates typed but not applied leave `from` and `to` unchanged. A reversed range keeps both dates; a browser shows an impossible day as an empty date input.

The three tab choices are links, so the active one gets `aria-current` and a visible selected style. The `.chip` utility's selected look depends on `aria-pressed`, which is for buttons, so it isn't used. A range, valid or not, marks none of them.

*Alternative:* client state, as on the event page's tabs. Rejected: the figures are computed on the server.

### Merging people

A person's key is their account when `participants.userId` is set, else that participant row. The key never uses `invitedUserId`, email, or name. Account ids, participant ids, and emails stay inside `dashboard.ts`: its result, which components receive, has a name, an `AvatarSource` from `resolveAvatar`, and a tab name for unlinked people. React keys must not use those ids either; the lists are static server markup, so position is enough.

Two linked accounts with the same display name stay two rows, and each then also carries its `@username`, which add-people search already shows to any signed-in person. The check covers everyone in by-person and history together, so a person reads the same in both. Same-named guests on one tab, and tabs with the same name, are accepted as they are: the tab's own page doesn't tell them apart either.

### Drafts and ordering of payments

By-person and history include draft tabs: the payments were made, even though a draft suggests none. Only the net position leaves drafts out.

`getPaymentsForEvents` sorts within each tab only, so history merges every tab's payments and sorts once per currency, by `createdAt` and then id, both descending. By-person rows go by paid plus received, descending, then name.

### Bars in CSS

The chart is a list with one row per month: label, bar, and amount, scaled to the largest month in that currency. Rows fit a phone and make the text available without extra markup. The bars are `aria-hidden`, as in `src/components/event/net-bar.tsx`. Months without spending are left out because a purchase date can be any day, so one mistyped year would otherwise add hundreds of empty rows.

With the split on, a bar holds one segment per tab, and the amounts are listed as text under the month. Both follow the legend's order, with "Other" last. The five colors are fixed, well-separated entries of `IDENTICON_PALETTE` (`src/lib/identicon.ts`), assigned by rank, with a neutral for "Other". Equal amounts rank the more recent tab first. Segments have a gap between them, and the legend names each color.

*Alternative:* a chart library. Rejected: a new dependency and client code for simple bars.

### Page and reuse

`src/app/(app)/dashboard/page.tsx` reads `searchParams`, calls `requireSession` with the path and its query string so signing in keeps the filter, loads, computes, and composes. Sections live in a new `src/components/dashboard/` folder and reuse `AppFrame`, `SectionCard`, `EmptyState`, `ErrorNote`, `Avatar`, `StatusTag`, `Fill`, and `formatCents`. Payment days use `formatTimestampDay` with `SERVER_TIME_ZONE`, so the day shown is the day filtered on.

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
