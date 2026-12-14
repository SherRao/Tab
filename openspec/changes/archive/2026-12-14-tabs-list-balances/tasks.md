# Tasks

## 1. Queries and ledger input

- [x] 1.1 Add `src/lib/ledger-input.ts` with `toLedgerExpenses` (stored expenses to `LedgerExpense`) and `groupMemberLookupFor`, and use them in `src/app/(app)/e/[token]/page.tsx` in place of its inline mapping. Verify: `pnpm build` type-checks and the event page's balances are unchanged.
- [x] 1.2 Add batched `getExpensesForEvents`, `getGroupsForEvents` (members ordered by participant id), and `getPaymentsForEvents` to `src/lib/queries.ts`, returning maps keyed by event id, and make `getExpenses`, `getGroupsForEvent`, and `getPaymentsForEvent` delegate to them. Verify: the existing integration suite passes against a local database.
- [x] 1.3 Add `summarizeTab` in `src/lib/tab-summary.ts` (receipts total, and the viewer's net from `computeNetBalances`, or null when not a participant) and `getTabSummaries(eventIds, viewerUserId)` in `src/lib/queries.ts`, loading every listed tab in a fixed number of queries. Verify: `src/lib/__tests__/tab-summary.test.ts` passes.

## 2. Tabs list

- [x] 2.1 Add `tabs.row` copy (`total`, `owe`, `getBack`, `settled`) to `src/content/en/tabs.ts`. Verify: `pnpm test src/content` passes.
- [x] 2.2 Move the list into `src/components/tabs/tab-list.tsx` (`TabList`) showing date, total, and balance in `label-mono` / `text-stone-500`, amounts in `font-mono tabular-nums`, owe in `text-debit` and get back in `text-accent-strong`; the meta wraps below the name under `sm`. Call `getTabSummaries` once from `src/app/(app)/tabs/page.tsx` for both lists. Verify by hand at 1280px and 390px: rows show the totals and balances, the event page shows the same balance, and nothing overflows.

## 3. Tests, docs, and checks

- [x] 3.1 Add `src/lib/__tests__/tab-summaries.integration.test.ts`: exact cents for the total and the viewer's balance with an uneven three-way split, a group-shared item with a remainder cent, tax allocation, and a recorded payment; a non-participant owner gets a null balance; a tab with no receipts is settled; the result equals the event page's computation. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5452/tab pnpm test` passes.
- [x] 3.2 Update `AGENTS.md` with the `tabs/` component folder and the new `src/lib/` modules. Verify: every file it names exists.
- [x] 3.3 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`. Verify: all pass.

## Workflow follow-up

- After the implementation PR merges, archive the change with `/opsx:archive`.
