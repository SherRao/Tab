# Tasks

## 1. Schema and date rules

- [x] 1.1 In `src/db/schema.ts`, add nullable `occurredOn` and `occurredTime` to `expenses` with the `expenses_occurred_check` constraint. Run `pnpm db:generate` and commit the SQL and `drizzle/meta` in the same commit. Verify: the migration only adds two columns and one check, and `pnpm db:migrate` applies it to a database that already has receipts.
- [x] 1.2 Add `src/lib/expense-dates.ts` with `parseOccurred` and `formatOccurred`, and tests in `src/lib/__tests__/expense-dates.test.ts`. Cover blank, date only, date and time, `HH:MM:SS` input, time without a date, `2026-02-30`, `0026-07-04`, `24:00`, midnight and noon, and formatting with `TZ` set away from UTC. Verify: `pnpm test src/lib/__tests__/expense-dates.test.ts` passes.

## 2. Saving and ordering

- [x] 2.1 In `src/lib/actions.ts`, add the optional fields to `ExpensePayload`, then validate and store them in both `saveExpense` and `updateExpense`. Add `src/lib/__tests__/expense-dates.integration.test.ts` covering create, edit, clearing, an unchanged `createdAt`, and refusal of an invalid date and of a time without a date. Verify: the file passes with `POSTGRES_URL` set.
- [x] 2.2 In `src/lib/queries.ts`, order `getExpensesForEvents` as described in `design.md`. In the same integration test file, cover every scenario of "Receipts are listed by when they happened". Verify: the file passes with `POSTGRES_URL` set.
- [x] 2.3 In the same integration test file, add the remainder scenario from "Purchase dates never affect money": 501, 500, and 499 cents consumed, and payments of 500 and 499, before and after reordering, with simplified payments on and off. Verify: the file passes with `POSTGRES_URL` set.

## 3. Editor

- [x] 3.1 Add `src/components/expense/receipt-date-fields.tsx` and its copy in `src/content/en/expense.ts` (labels and both error messages). The time is disabled while the date is blank, and leaving the date field blank clears the time. Add the component to the `expense/` list in `AGENTS.md`. Verify: clicking each label focuses its input, and each input has an accessible name.
- [x] 3.2 Wire the fields into `src/components/expense/expense-editor.tsx`: initial values, state, the `badInput` and `parseOccurred` checks in `handleSave`, and the payload. Pass stored values from `src/app/(app)/e/[token]/expenses/[id]/edit/page.tsx`. Verify in the running app: a new receipt, an edited one, and a scanned one each save correctly, and a half-typed date, a half-typed time, and the year 26 are each blocked with the right message.

## 4. Receipt card, privacy, and docs

- [x] 4.1 Show the date in `src/components/event/receipt-list.tsx` using a new `metaDated` in `src/content/en/event.ts`, with the fields passed from `src/app/(app)/e/[token]/page.tsx`. Extend `src/app/__tests__/event-pages.test.ts` to check they reach `ReceiptList`. Verify: the test passes, and in the running app dated, dated and timed, and undated cards match the spec at phone and desktop widths.
- [x] 4.2 In `src/content/en/privacy.ts`, add the optional date and time to what Tab keeps about receipts, and update the "Last updated" date. Verify: `/privacy` shows both.
- [x] 4.3 In `AGENTS.md`, describe `src/lib/expense-dates.ts`, the new `expenses` columns, and the receipt order. Verify: the text matches the code.

## 5. Final checks

- [x] 5.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, with `POSTGRES_URL` set so the integration tests run. Verify: all four pass and no integration test is skipped.
