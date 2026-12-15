# Proposal

## Why

A receipt only records when it was entered into Tab, never when the purchase happened. Groups often enter receipts late (last night's dinner the next morning), so the list can't show which day a receipt belongs to or put a day's receipts in order. Requested in [#318](https://github.com/SherRao/Tab/issues/318).

## What Changes

- The expense editor, new and edit, gains an optional date and an optional time. The time is available only once a date is set, and clearing the date clears the time.
- A receipt card shows the date, and the time when set, on its meta line. An undated receipt's card looks the same as today.
- Receipts are listed by when the purchase happened, oldest first. An undated receipt uses the time it was entered.
- `expenses` gains two nullable columns, `occurred_on` and `occurred_time`. `created_at` is unchanged.
- The privacy page mentions the new data.

Decisions on the issue's open questions:

- **Date and time ship together.** One formatter covers both cases, and the time is what orders receipts within a day.
- **The tab's own dates don't limit, prefill, or warn about a receipt's date.** Flights and deposits are often paid before a trip starts.
- **The list reorders after saving.** The editor doesn't show the list, so there is nothing to reorder live.

## Non-goals

- Reading the date from a scanned receipt. The scanner doesn't return one today, and printed dates such as `04/07/26` are ambiguous between day-first and month-first. This can be a follow-up; until then a scanned draft opens with a blank date.
- Sort controls, grouping by day, or filtering by date.
- Backfilling dates on existing receipts.
- Time zones on receipts. The time is what the merchant's clock said.
- Showing the date in exports (#224) or link previews (#316).
- Any change to balances, settle-up, or payments.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `expenses`: adds requirements for an optional purchase date and time, how it is displayed, and the order receipts are listed in.

## Impact

- **Schema:** `src/db/schema.ts` and one generated, additive migration in `drizzle/`.
- **Server:** `src/lib/actions.ts` (save and update), `src/lib/queries.ts` (ordering), and a new `src/lib/expense-dates.ts`.
- **UI:** the expense editor, the edit page, the event page, and the receipt list.
- **Copy:** `src/content/en/expense.ts`, `event.ts`, and `privacy.ts`.
- **Access:** unchanged. Anyone signed in with the link can set the date, and anyone with the link can see it, as with the rest of a receipt.
- **Dependencies:** none added.
