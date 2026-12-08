# Design

## Context

- `src/app/(app)/e/[token]/page.tsx` computes `nets = computeNetBalances(...)`
  and then `transfers = simplifyDebts(nets)`. `transfers` feeds both
  `ViewerSummary` (the "you owe N people" count) and `PaymentsPanel` (the
  settle-up list and "Mark as paid").
- Net balances come from aggregate paid/consumed totals. Once they're
  aggregated, nothing remembers who consumed what on whose receipt, so the
  direct mode can't be built from `nets` alone. It needs the per-expense
  consumption.
- `getEventByToken` (`src/lib/queries.ts`) already selects the full `events`
  row, so a new column reaches the page without changing the query.
- Owner-only writes follow `deleteEventAction`: `requireSession()`, compare
  `detail.event.ownerId` to the viewer, and redirect with an error code built
  by `eventErrorPath`.

## Goals / Non-Goals

**Goals:**

- Direct transfers that reconcile to the same net balances as simplified mode,
  to the cent.
- No refactor of the existing split logic. Direct mode reuses the code that
  computes consumption today.

**Non-Goals:**

- Changing `computeConsumption`, `computeNetBalances`, or `simplifyDebts`
  behavior.
- Optimistic UI for the toggle. A normal form post plus `revalidatePath` is
  fine.

## Decisions

### 1. Pairwise ledger built per expense from `computeConsumption`

Add `directTransfers(participants, expenses, groupMemberLookup, payments): Transfer[]`
to `src/lib/ledger.ts`:

1. For each expense, run `computeConsumption(participants, [expense], lookup)`
   and, for each participant `c` other than the payer with consumed `x ≠ 0`,
   add `x` to `owed[c → payer]`.
2. For each payment `from → to`, subtract `amountCents` from `owed[from → to]`.
3. For each unordered pair `{a, b}`, `d = owed[a→b] − owed[b→a]`. If `d > 0`,
   emit `a → b` for `d`. If `d < 0`, emit `b → a` for `−d`.
4. Cancel loops: while the netted debts contain a directed cycle (found by a
   DFS over ids and neighbors in ascending order, so the result is
   deterministic), subtract the cycle's smallest amount from every edge on it
   and drop edges that reach zero. Each pass removes at least one edge, so it
   terminates, and the result has no cycles.
5. Sort by `amountCents` descending, then `fromId`, then `toId`, so the order
   is stable.

Step 4 was added after manual QA. A pays C what simplified mode suggested
(B paid for A, C paid for B), and the owner then switches to direct mode.
Without step 4, a settled tab showed A → B → C → A for $10 each. Subtracting
the same amount around a cycle leaves every participant's net unchanged.
With no cycles, all-zero nets mean no edges at all, because a non-empty
acyclic graph has a node with only outgoing debt. So a settled tab shows
"all settled" in both modes, and cancelling a cycle never creates an edge.

_Alternative:_ hiding direct transfers only when every net is zero. That's
rejected: it fixes the fully settled case but still shows loops on a
partially settled tab.

Calling `computeConsumption` with a single expense reuses the exact
splitting, group resolution, unassigned-item fallback, and tax/tip/remainder
allocation that produces the net balances. All values are integer cents
already, so the pairwise sums add no rounding. Per participant, the transfers
in minus the transfers out equal `paid − consumed + sent − received`, which is
the net balance.

_Alternative:_ factoring a `consumptionForExpense` helper out of
`computeConsumption`. That's cleaner, but it refactors money code that has a
lot of edge-case handling (C1/C3/C5). The per-expense call costs O(E·P), which
is trivial at tab sizes, and it can be refactored later without changing
behavior.

_Alternative:_ deriving direct debts from `nets` (e.g. by proportion). That's
rejected: it can't tell who owes whom.

### 2. Setting lives on `events`

`simplify_debts boolean NOT NULL DEFAULT true` in `src/db/schema.ts`
(`simplifyDebts: boolean("simplify_debts").notNull().default(true)`), plus a
generated migration in `drizzle/`. The default backfills existing rows to
`true`, so current events don't change. The event create action needs no
change.

### 3. Owner-only toggle action

`setSimplifyDebtsAction(formData)` in `src/lib/actions.ts` reads `token` and
`enabled` (`"true"`/`"false"`), calls `requireSession()`, and checks
`ownerId === viewer.id`. A non-owner is redirected to
`eventErrorPath(token, "settings", "only_owner_can_change_settings")`.
Otherwise it updates the row and calls `revalidatePath(`/e/${token}`)`.

**Access change:** this adds a restricted write. It's owner-only because it
changes what every participant is told to pay. It's an event-level setting,
like deleting the event, and isn't an additive write like adding an expense.

Error plumbing: add a `"settings"` slot to `eventErrorPath`, the
`only_owner_can_change_settings` code to `MESSAGE_KEY` in
`src/lib/event-errors.ts`, `settingsError` to the page's `searchParams` and to
the `resolveEventError(...)` call, and `errors.settingsOnlyOwner` to
`src/content/en/event.ts`.

### 4. UI: `settle-mode-toggle.tsx` in `src/components/event/`

A server component that renders a one-line status under the "Settle up"
heading, e.g. "Simplified payments: on · fewest transfers". For the owner, it
also renders a `<form action={setSimplifyDebtsAction}>` with a hidden token and
the target value, submitted through the existing `ui/submit-button` and styled
`btn-ghost`. `PaymentsPanel` is a client component, so the page passes the
toggle in as a `modeControl: React.ReactNode` prop, and the panel renders it
right after its `SectionHeading`. `ViewerSummary` and the settle-up list keep
taking `transfers` unchanged.

Copy goes under `event.payments.mode` in `src/content/en/event.ts`: label,
on/off status, one-line explanation of each mode, turn-on/turn-off button text,
and pending text.

### 5. Page wiring

```ts
const transfers = event.simplifyDebts
  ? simplifyDebts(nets)
  : directTransfers(ledgerParticipants, ledgerExpenses, groupMemberLookup, ledgerPayments);
```

`ledgerParticipants` is already built further down the page. Move it up so it's
defined before this line.

## Risks / Trade-offs

- [Direct mode can show more transfers, sometimes in both directions across
  the graph] → That's the point of the mode. The status line explains it.
- [A payment made under simplified mode (A→C) shows up in direct mode as C
  owing A, if A had no direct debt to C] → Correct per the spec ("Payment to
  someone not owed directly"). Nets still balance. A scenario covers it.
- [Per-expense `computeConsumption` calls drift from the aggregate if someone
  later changes allocation across expenses] → A unit test asserts that the
  per-participant transfer sums equal `computeNetBalances` on a mixed fixture
  (itemized + even + groups + payments + remainder).

## Migration Plan

Generate the migration with `pnpm db:generate`. The new column has a default,
so it's safe to deploy before the code. Rolling back the code leaves an unused
column. Dropping it would need a new migration.
