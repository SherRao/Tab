## Why

`split-ux-redesign` gave whole-expense splits custom weights (Equal / % / $ per
person), but a line item can still only be split equally between its assignees
or by integer quantity. "Alice had two-thirds of the wine" or "Bob covers $5 of
the platter" can't be entered without switching the whole receipt to "As a
total" and losing the itemization. That work (tasks 5.3, 5.4, 5.8, and half of
7.3) was carved out of `split-ux-redesign` so that change could close; this
change picks it up, along with the duplicate item-assignment storage left
over from 9.1d.

## What Changes

- Add an **"Adjust shares"** control to each line item in the "By items"
  editor, opening the same Equal / Percent / Amount editor the "As a total"
  panel uses, scoped to that item's amount.
- **Extract the share editor** (`ShareEditorModal`, currently private inside
  `total-shares-panel.tsx`) into a reusable component that takes the amount it
  splits and a list of people, so the total-level panel and line items share it.
- **Validate item-level weights with the same rules as total-level ones**
  (`checkTotalShares` against the item amount): fixed amounts off the top,
  percents of the remainder totalling 100%, no percent+equal mix. Today item
  shares are only checked for a single weight type and a positive weight.
- **Store per-unit quantity splits exactly.** The quantity splitter currently
  turns quantities into rounded percents (3333 × 3 = 9999). Store them in a
  form that sums exactly (see design), so item validation can be strict.
- **Make `expense_shares` the only store for item assignment.** Assignees and
  quantities are written to both `line_item_shares` and item-level
  `expense_shares`; the edit page and receipt list read the former, the ledger
  the latter. Read everything from `expense_shares`, then stop writing
  `line_item_shares`. **BREAKING (data):** needs a backfill migration for old
  itemized expenses that have no item-level `expense_shares` rows.
- **Per-person weight badges** (Equal / % / $) in the balance breakdown, so a
  custom item or total split is visible after saving.
- Optional: a percent slider alongside the number input in the share editor.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `expense/weighted-shares` — item-level shares gain the full Equal / Percent /
  Amount weight set and the same validation as total-level shares; item
  assignment is read only from `expense_shares`. This capability is introduced
  by `split-ux-redesign`, so **that change must be archived first**.

## Impact

- `src/components/expense/` — `line-item-row.tsx` (new control + per-item
  share state on `EditorItem`), `total-shares-panel.tsx` (modal extracted),
  `expense-editor.tsx` (`buildShares` emits custom item weights).
- `src/lib/share-rules.ts` — item-level checks reuse `checkTotalShares`.
- `src/lib/queries.ts`, `src/lib/expense-hydrate.ts`, the edit page and
  `receipt-list` — hydrate item assignees and weights from `expense_shares`.
- `src/lib/actions.ts` — stop writing `line_item_shares`.
- `src/db/schema.ts` + a drizzle migration — backfill, then (in a follow-up
  release) drop `line_item_shares`.
- `src/lib/ledger.ts` — the no-shares fallback that reads item `participantIds`
  becomes dead once the backfill runs; the breakdown carries each person's
  weight type for the badges.
- `src/content/en/expense.ts` — copy for the item control, badges and any new
  validation messages.
