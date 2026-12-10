# Design

## Context

See proposal.md (Why) for the drift this removes. Current state:

- `saveExpenseAction` and `updateExpenseAction` (`src/lib/actions.ts`)
  insert each line item, then a `line_item_shares` row per assignee
  (`quantity: pq[id] ?? 1`), then `expense_shares` from the payload via
  `insertExpenseShares`. Item-level weights come from `buildShares` in
  `src/components/expense/expense-editor.tsx`: if the line has a quantity and
  the assignees' units sum above zero, each assignee gets
  `percent = round(units / quantity × 10000)`; otherwise `equal` 10000.
- `getExpenses` (`src/lib/queries.ts`) builds `participantIds` and
  `participantQuantities` per item from `line_item_shares`. These feed the
  receipt list (`e/[token]/page.tsx`), the edit page, and the ledger's
  no-shares fallback in `computeConsumption` and
  `computeParticipantBreakdown`.
- `unassignedItemWarnings` (`src/lib/warnings.ts`) already reads
  `expense_shares`.
- No migration has ever backfilled `expense_shares`; `0002` only created it.

## Goals / Non-Goals

**Goals:**
- One table holds item assignees, units, and weights.
- The backfill is a single SQL migration that is safe to re-run in effect:
  it only touches itemized expenses with no item-level rows.
- Each release can roll back to the previous one without data loss.

**Non-Goals:**
- Changing the ledger's math for any expense that already has item-level
  shares.
- Touching `even` expenses or their no-shares fallback.

## Decisions

**1. Add `expense_shares.quantity` (nullable integer) instead of deriving
units from weights.** Units can be reconstructed from
`percent × quantity / 10000` for small quantities, but the rounding makes it
fragile and it cannot represent "assigned with no units" distinctly from
"0%". A column says exactly what the user entered. It is null on total-level
rows and on item rows for lines without a quantity.
*Alternative:* keep `line_item_shares` only for quantities. Rejected: it
leaves two tables describing one assignment, which is the problem.

**2. Weights stay the ledger's input.** The ledger keeps reading
`weightType`/`weightValue`; `quantity` is for display and editing only. So
the ledger's math is unchanged for every expense that already has item
shares, and the 3-units-at-3333 case stays exact through
`allocateByWeights`.

**3. The client sends units with each item share.** The item-level rule
moves out of the editor's `buildShares` into `buildItemShares`
(`src/lib/item-shares.ts`), which adds `quantity` to shares built from units
(0 for an assignee with no units); `insertExpenseShares` stores it. The server
does not trust it for money: weights are still validated by
`assertValidShares`. A quantity must be a non-negative integer no larger than
the line's quantity, checked alongside the existing payload limits. When an
itemized payload carries no item-level shares at all (a caller that only sends
`participantIds`, as several tests do), the save actions derive them with the
same `buildItemShares`, so an expense is never stored without its
assignments.

**4. Backfill rule matches a new save.** In the migration, for each
itemized expense with no `expense_shares` row where `line_item_id` is set:
- delete its total-level rows (`line_item_id IS NULL`), which the 13.1 bug
  left behind and the itemized ledger branch never used correctly;
- for each line item with `line_item_shares` rows: if `line_items.quantity >
  0` and the assignees' quantities sum above zero, insert `percent`
  `round(q / quantity × 10000)` with `quantity = q`; otherwise insert `equal`
  10000 with null quantity.

Lines with no assignees get no rows, which the ledger already treats as
unassigned (split across everyone, and flagged by the warnings).
Legacy `line_item_shares` stored a missing unit count as 1, so on a per-unit
line those rows are taken at face value (1 unit); the old rows can't tell
"1 unit" from "not entered".
*Alternative:* reproduce the old fallback exactly (equal among assignees,
unassigned items consume nothing). Rejected: an item that consumes nothing
leaves balances that don't sum to zero, and the fallback ignored quantities
the user entered.

**4b. Recover units on per-unit rows saved since `0002`.** Those expenses
already have item-level rows, so decision 4 skips them, but their new
`quantity` column is null. Without units the editor would reload them blank,
and re-saving would turn their per-unit split into an equal one. The same
migration sets `quantity = round(weight × line quantity / 10000)` on item
`percent` rows with no quantity. It inverts the editor's rounding exactly for
any quantity under 10,000, and gives 0 (not `line_item_shares`' default of 1)
for an assignee who had no units. The insert in decision 4 rounds in double
precision with `floor(x + 0.5)`, the same arithmetic as `Math.round`, so a
converted weight is identical to one the editor would save. Both statements
guard against malformed old rows so the migration can't fail on overflow: the
insert caps units at the line's quantity (as the editor and save actions do),
and the recovery skips weights above 100%, which never came from a unit split.

**5. Remove the itemized fallback in the ledger in release 1.** After the
backfill, every itemized expense with assignees has item rows. An itemized
expense with no rows at all now goes through the normal per-item path (each
item unassigned), matching a new expense saved with nothing assigned. The
`even` no-shares fallback stays.

**6. Readers switch in release 1, writers in release 2.** Release 1 reads
only `expense_shares` but still writes `line_item_shares`, so rolling back
to the previous release finds current data. Release 2 stops writing it and
drops the table in its own migration. `getExpenses` keeps its
`participantIds` / `participantQuantities` shape, built from item-level
rows, so the pages and editor change minimally.

Group rows: the "By items" editor only assigns participants to items, so
item-level rows carry `participantId`. If a group row is ever scoped to an
item, `participantIds` lists nobody for it; the ledger still resolves it.

## Risks / Trade-offs

- [Balances move for legacy and bug-window expenses] → Before deploying,
  run the count query from tasks.md on production and note the number in
  the PR. Every move is towards what the recorded assignments say.
- [A rollback after release 2 has no `line_item_shares`] → Release 1 code
  doesn't read it, so rolling back to release 1 is safe; rolling back to
  anything older is not, and the release 2 PR says so.
- [Backfill percent rounding] → Same `Math.round` as the editor, so a
  converted expense equals one saved today; `allocateByWeights` keeps the
  cents exact.

## Migration Plan

1. Release 1: generated migration `0011` adds `expense_shares.quantity`;
   custom migration `0012` runs the backfill and the unit recovery
   (decisions 4 and 4b). Deploy code that reads only `expense_shares` and
   writes both tables.
2. Verify on production that no itemized expense with `line_item_shares`
   rows lacks item-level `expense_shares`.
3. Release 2: stop writing `line_item_shares`; drizzle migration drops it.
   Update `AGENTS.md` to say splits live in one table.
