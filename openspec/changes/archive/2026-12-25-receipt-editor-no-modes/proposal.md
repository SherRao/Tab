# Proposal

## Why

The receipt editor asks "How should this be split?" before anything else, and the two answers lead to different forms: different people pickers, fixed amounts in one and units in the other, and tax and tip fields that do nothing in one of them. It is confusing, and it can't express "split it evenly, except the wine".

## What Changes

- The "By items / As a total" choice is gone. A receipt starts as a total split between everyone; adding items is optional detail.
- With items, whatever the total has left over is an **Everything else** line with its own split.
- One split picker (people, groups, equal / percent / fixed amount / units) serves the whole receipt and every line. Lines gain fixed amounts and typed percents.
- Item lines are collapsed to a summary with name chips. **Tap to claim** assigns lines by picking a person, then tapping what they had.
- Each person's share of the receipt is shown while editing: a column beside the form on wide screens, a bar above Save on phones.
- Items that change nobody's share stay visible with an info badge; lines that can't be claimed say why.
- Tax and tip fields appear only when they can matter.
- Receipt cards and balance breakdowns stop naming a split mode.
- The editor no longer warns about unassigned lines, since a line reads Everyone. The event page still warns.
- Existing receipts keep every cent they have today.

The agreed design is `prototype.html` in this folder (a static mock, not app code).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `expenses`: one editing flow, the Everything else line, the split picker, tap to claim, the share preview, no mode labels.
- `expense-weighted-shares`: fixed amounts on lines, a split for the leftover of an itemized receipt, validation for both.
- `expense-groups`: groups are chosen in the one split picker.
- `receipt-scanning`: the mismatch warning on a scanned draft is replaced by Everything else or the discount note.

## Non-goals

- A per-person "why do I owe this" breakdown in the editor.
- New split kinds, or custom shares for groups (groups still split equally).
- Changing how spare cents, tax, tip, or discounts are divided.
- Redesigning the scan step or the event page beyond removing mode labels.

## Impact

- `src/components/expense/` (editor rebuilt; mode selector and share modal removed), the new and edit expense pages.
- `src/lib/ledger.ts`, `share-rules.ts`, `item-shares.ts`, `expense-hydrate.ts`, `queries.ts`, `actions.ts`.
- `src/content/en/expense.ts`, `event.ts`; receipt list and balance breakdown.
- No new columns and no access changes. One small data migration removes share rows the ledger already ignores.
