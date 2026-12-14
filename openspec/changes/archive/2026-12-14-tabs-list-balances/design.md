# Design

## Context

The event page nets balances by loading participants, expenses (with line
items and shares), groups, and payments for one event, mapping the expenses to
`LedgerExpense`, and calling `computeNetBalances`. The `/tabs` list needs the
same number for every tab the viewer owns or is on.

## Decisions

### Batch the loaders, keep one code path

Calling the event page's loaders once per tab would cost about seven queries
per tab. Instead, the expense, group, and payment loaders take a list of event
ids (`getExpensesForEvents`, `getGroupsForEvents`, `getPaymentsForEvents`) and
return a map keyed by event id. The single-event loaders the event page uses
(`getExpenses`, `getGroupsForEvent`, `getPaymentsForEvent`) now call the
batched ones with one id. `getTabSummaries` adds one participants query, so
the summaries cost at most seven queries for any number of tabs.

Because both pages read through the same loaders and the same mapping
(`toLedgerExpenses`, `groupMemberLookupFor` in `src/lib/ledger-input.ts`) into
the same `computeNetBalances`, the list and the event page can't drift.

### Stable group member order

Rounding remainders go to participants in the order shares resolve, so a
group's member order can decide who gets an odd cent. Group members were read
without an `ORDER BY`; they're now ordered by participant id. Both pages share
the loader, so they always agree, and the order no longer depends on how
PostgreSQL happens to return rows.

### Viewer identity

The viewer's participant is the first one (lowest id) linked to their
account, as on the event page. A null balance means "not a participant", and
the row omits it.

## Risks

- A viewer with hundreds of large tabs loads every receipt on each `/tabs`
  visit. That's the same data the event pages load, done in seven queries, and
  fine at today's scale. Storing balances would be a separate change.
