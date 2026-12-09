# Proposal

## Why

Saving an itemized expense writes each line's assignees twice: to
`line_item_shares` (people and unit quantities) and to `expense_shares`
(people and weights). The ledger and the unassigned-item warnings read
`expense_shares`, while the receipt list, the edit page, and the ledger's
legacy fallback read `line_item_shares`. The two already disagree in
practice:

- On a line with a quantity, an assignee with no unit count is saved as
  quantity 1 in `line_item_shares` but as a 0% weight in `expense_shares`.
  The ledger charges them nothing, while the edit form shows them having
  one unit.
- Itemized expenses saved before `expense_shares` existed have no item-level
  rows. The ledger falls back to `line_item_shares` for them, but the
  warnings report every one of their items as unassigned.
- Itemized expenses saved while the itemized share bug (fixed in
  `split-ux-redesign` 13.1) was live have only total-level rows. The ledger
  ignores their assignments and splits every item across all participants,
  while the receipt list shows the recorded assignees.

One record per fact removes this whole class of drift.

## What Changes

- `expense_shares` becomes the only record of who had each line item and how
  many units each person had. It gains a nullable `quantity` column for
  per-unit splits.
- A migration backfills item-level `expense_shares` for every itemized
  expense that has none, from `line_item_shares`, using the same rule the
  editor uses today. It also removes the stray total-level rows that the
  13.1 bug left on itemized expenses.
- The receipt list, edit page, and expense query read item assignees and
  quantities from `expense_shares`.
- The ledger and the balance breakdown drop the itemized fallback that reads
  `line_item_shares`.
- Rollout over two releases: the first release keeps writing
  `line_item_shares` so a rollback still has current data; a follow-up
  release stops writing it and drops the table.
- **Balance changes for some existing expenses**, all corrections. The three
  cases above now compute from the recorded assignments, as an equivalent
  expense entered today would. No other expense's balances change.

## Non-goals

- New split options. Custom % or $ weights on a single line item (the
  dropped `line-item-custom-shares` change) are out of scope.
- Changing how `even` ("As a total") expenses are stored, including the
  ledger's equal-split fallback for an `even` expense with no shares.
- Changing the rounding of per-unit percent weights (3 units become
  3333 basis points each); `allocateByWeights` already keeps every split
  exact to the cent.
- Any UI or copy change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `expense-weighted-shares`: item-level shares become the single record of
  line-item assignees and per-unit quantities, and legacy itemized expenses
  are backfilled into them.

## Impact

- **Schema:** `expense_shares.quantity` added (migration with a data
  backfill); `line_item_shares` dropped in the follow-up release.
- **Code:** `src/db/schema.ts`, `src/lib/actions.ts`
  (`saveExpenseAction`, `updateExpenseAction`), `src/lib/queries.ts`
  (`getExpenses`), `src/lib/ledger.ts` (`computeConsumption`,
  `computeParticipantBreakdown` fallbacks),
  `src/components/expense/expense-editor.tsx` (`buildShares` sends
  quantities), `src/app/(app)/e/[token]/page.tsx`,
  `src/app/(app)/e/[token]/expenses/[id]/edit/page.tsx`,
  and `AGENTS.md` (the two-table note).
- **Access:** none. The same actions write the same expenses under the
  same session checks.
- **Data:** balances move for the legacy and bug-window expenses described
  above. A pre-deploy query counts them on production first.
