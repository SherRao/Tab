# Proposal

## Why

Settle-up always simplifies debts: if A owes B and B owes C, Tab tells A to pay
C, someone A may have no tab with at all. That gives the fewest transfers, but
some groups find it confusing or would rather pay back the person who actually
covered them. They need a way to turn simplification off.

## What Changes

- Add a per-event **Simplified payments** setting. It defaults to on, so every
  existing and new event behaves exactly as it does today.
- When it's off, settle-up suggests **direct** transfers: each person pays back
  the people who paid for what they consumed. Debts are netted only within a
  pair (if A owes B $10 and B owes A $4, A pays B $6), never routed through a
  third person.
- Payments recorded between two people reduce the direct debt between that
  pair. A payment to someone you didn't owe directly shows up as that person
  owing you.
- Each participant's net balance stays the same in both modes; only the list of
  suggested transfers changes.
- The event owner can flip the setting from the event page. Everyone else sees
  which mode is active but can't change it.
- New `events.simplify_debts` boolean column (not null, default `true`) and a
  migration.

## Non-goals

- No per-viewer override: the setting belongs to the event, so everyone sees the
  same suggestions.
- No change to how expenses are split, rounded, or turned into net balances.
- No setting at create time. The `/create` form stays as it is; owners change
  the setting on the event page.
- The landing-page ledger demo keeps showing simplified transfers.
- No other debt-minimizing algorithm (e.g. optimal min-transfers). The greedy
  algorithm stays as the "on" behavior.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `balances`: "Debt simplification" now applies only when the event's setting
  is on. New requirements cover the setting itself (default, who can change it)
  and the direct, pairwise settlement used when it's off.

## Impact

- `src/db/schema.ts` + new migration in `drizzle/` (`events.simplify_debts`).
- `src/lib/ledger.ts`: new pure function for pairwise transfers; per-expense
  consumption factored out of `computeConsumption` so both paths share it.
- `src/lib/actions.ts`: new owner-only `setSimplifyDebtsAction`.
- `src/app/(app)/e/[token]/page.tsx`: chooses the transfer function from the
  event setting.
- `src/components/event/`: a new settle-up mode toggle in `payments-panel`'s
  section. `src/content/en/event.ts`: its copy.
- Tests: ledger unit tests (exact cents, remainder case) and an integration test
  for the action's access rule.
