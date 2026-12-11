# Proposal

## Why

The `/tabs` list shows only each tab's name and date. To see how much a tab
came to, or whether you still owe anyone on it, you have to open every tab
one by one. A glance at the list should answer "where do I stand?".

## What Changes

- Each row in "Tabs you own" and "Tabs you're on" also shows the **tab's
  total**: the sum of every receipt's total, the same figure as the event
  page header.
- When the signed-in viewer is a participant on the tab, the row shows the
  **viewer's balance**: "You owe $X", "You get back $X", or "You're settled".
  The number is the same net the event page's "Your balance" card shows,
  including group shares, rounding, and recorded payments.
- A tab the viewer owns but isn't a participant on shows the total only.
- On phones the date, total, and balance sit on their own line below the
  tab name so nothing overflows at 390px.
- The list loads every tab's numbers in a fixed number of queries, however
  many tabs the viewer has.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `events`: the `/tabs` list adds each tab's total and the viewer's balance.

## Non-goals

- Showing who the viewer owes or how many people, or settle-up suggestions,
  on the list. The event page stays the place for that.
- Sorting or filtering the list by balance.
- Caching or storing balances. They're computed on each request from the
  same ledger the event page uses.
- Schema changes.

## Impact

- `src/lib/queries.ts`: batched loaders for expenses, groups, and payments
  across several events (the single-event loaders delegate to them), and a
  summary query for the `/tabs` list.
- New pure helpers in `src/lib/` that map stored expenses to ledger input
  (shared with the event page) and summarize one tab.
- `src/app/(app)/tabs/page.tsx` and a new `src/components/tabs/tab-list.tsx`.
- Copy in `src/content/en/tabs.ts`.
- Unit and integration tests. No new dependencies, no migration, no change to
  who can read anything: the list only shows tabs the viewer owns or is on.
