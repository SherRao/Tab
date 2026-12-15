# Design

## Context

See `proposal.md` for motivation. What shapes the approach:

- `events.startsOn` / `endsOn` are `date(..., { mode: "string" })` with a check constraint. `src/lib/event-dates.ts` validates them with `isCalendarDay` and formats them in UTC.
- `getExpensesForEvents` in `src/lib/queries.ts` orders by `asc(expenses.id)`. The event page derives the receipt cards, the share-by-receipt breakdown, and the unassigned-item warnings from that one array, and matches `ledgerExpenses[index]` to it by position.
- The ledger doesn't depend on expense order. Each expense is split and rounded on its own, the results are summed, and `directTransfers` sorts its output.
- The editor saves through a button's click handler, not a form submission, so the browser's own date validation never runs.
- `ReceiptList` is a server component.

## Goals / Non-Goals

**Goals:** one place that validates and formats purchase dates; one ordering that every consumer shares.

**Non-Goals:** a general date-time field in `ui/`. Only the expense editor needs one.

## Decisions

### Two nullable columns and a check constraint

`occurredOn: date("occurred_on", { mode: "string" })` and `occurredTime: time("occurred_time", { precision: 0 })`, plus `expenses_occurred_check`: `occurred_time IS NULL OR occurred_on IS NOT NULL`.

A single `timestamp` column can't express "date known, time unknown" without a flag or a sentinel midnight, and it invites time-zone conversion.

### Sort in the query

In `getExpensesForEvents`, order by:

```sql
coalesce(occurred_on + coalesce(occurred_time, time '00:00'), created_at), id
```

`date + time` gives a `timestamp` without time zone, the same type as `created_at`, so one expression gives a consistent total order. Every consumer gets it, and the positional match on the event page still holds. Sorting in `ReceiptList` instead would leave the breakdown in a different order from the cards.

The existing `expenses_event_idx` already narrows the rows to the tab, so no new index is needed.

### A new `src/lib/expense-dates.ts`

Pure and client-safe, next to `event-dates.ts` and reusing its `isCalendarDay`:

- `parseOccurred(date, time)` takes `string | null | undefined` for each, treats blank as null, and returns `{ ok: true, occurredOn, occurredTime }` or `{ ok: false, field: "date" | "time" }`. It accepts `HH:MM` and Postgres's `HH:MM:SS`, and returns `HH:MM`. A time without a date fails on `date`.
- `formatOccurred(occurredOn, occurredTime)` returns the display string or null. It builds the value with `Date.UTC` and formats with `Intl.DateTimeFormat("en-US", { timeZone: "UTC", ... })`. The year is always shown, as in the tab header.

Postgres returns `19:42:00` for a `time`, so the edit page trims the seconds before giving it to the editor.

`event-dates.ts` is about a tab's range (end after start), so these rules don't belong in it.

### Editor field in its own component

`src/components/expense/receipt-date-fields.tsx` renders the date and time under "Paid by" and "Total", side by side from `sm` up and stacked on phones, where a half-width native date input cuts off its year. Labels use `Field` with `htmlFor` and an input `id`, because `Field` doesn't wrap its input and an unlinked label leaves the control unnamed for screen readers.

A partly typed native date input reports `value === ""`, the same as blank. The only signal is `input.validity.badInput`, so the editor reads it from refs when saving, then runs `parseOccurred`. Otherwise a half-typed date would be dropped without a word.

### Invalid values on the server throw

`ExpensePayload` gains optional `occurredOn` and `occurredTime` (`string | null`), with a missing value meaning null. `saveExpense` and `updateExpense` both call `parseOccurred` and throw a plain `Error` when it fails. The editor catches every invalid value first, so a bad one means a tampered payload, which by convention throws instead of returning an `ActionError` code.

### Copy

`event.receipts` gains `metaDated: "Paid by {name} · {mode} · {when}"` beside `meta`, matching how payments use `whenWithNote`. `expense.editor` gains the two labels and the two error messages.

### Access

No change. Writes still need `requireSession()` and the token.

## Risks / Trade-offs

- **An undated receipt is placed by its UTC entry time, while a dated one uses local wall-clock time.** In Toronto, an undated receipt entered at 9 PM on Tuesday sorts as early Wednesday, so it can land on the wrong side of a dated neighbour. → Accepted: Tab doesn't know the group's time zone, and setting a date fixes it.
- **A receipt entered just now can appear in the middle of the list.** → The card shows the date that put it there. Undated tabs keep today's order.
- **Chrome blanks a native date input for a moment while a day or month is retyped with a leading zero (`05` over `04`).** → The time is cleared when the date field loses focus still blank, not on every change, so correcting a date keeps the time. Saving drops the time of a blank date in any case.
- **Node's `Intl` puts a narrow no-break space before "PM".** → Tests normalize whitespace. There is no hydration mismatch, because the list renders only on the server.

## Migration Plan

One additive migration: two nullable columns and a check that every existing row passes. The running version ignores the new columns, so it is safe to migrate before deploying. To roll back, redeploy the previous version and leave the columns in place.
