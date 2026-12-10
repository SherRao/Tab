# Tasks

## 1. Schema: store units on item shares (release 1)

- [x] 1.1 Add nullable `quantity` integer to `expenseShares` in `src/db/schema.ts`, run `pnpm db:generate`, and commit the generated SQL in `drizzle/` with it. Verify: `pnpm db:migrate` applies cleanly on a fresh database and `\d expense_shares` shows the column.

## 2. Write units with item shares (release 1)

- [x] 2.1 Move the item-level rule from `buildShares` in `src/components/expense/expense-editor.tsx` into `buildItemShares` (`src/lib/item-shares.ts`), attaching `quantity` to item-level shares built from units (0 for an assignee with no units) and leaving it off equal shares. Verify: `src/lib/__tests__/item-shares.test.ts` asserts the emitted shares for "3 beers, Alice 2, Bob 1" and for "Alice 3, Bob none".
- [x] 2.2 In `src/lib/actions.ts`, accept `quantity` on payload shares, reject a negative, non-integer, or larger-than-the-line value next to the existing payload checks, and store it in `insertExpenseShares`; derive item shares with `buildItemShares` when an itemized payload sends none. Keep writing `line_item_shares` unchanged. Verify: an integration test in `src/lib/__tests__/` saves a per-unit expense and reads back each share's quantity, and a bad quantity is rejected.

## 3. Backfill legacy itemized expenses (release 1)

- [x] 3.1 Add a custom migration (`pnpm drizzle-kit generate --custom --name backfill_item_shares`) implementing design decision 4: for itemized expenses with no item-level `expense_shares`, delete their total-level rows and insert item rows from `line_item_shares` (percent with `quantity`, or equal). Verify: re-running the statements against an already-migrated database inserts nothing.
- [x] 3.2 Add `src/lib/__tests__/backfill-item-shares.integration.test.ts`: seed three expenses by raw insert (pre-shares with a quantity line and an unassigned line; total-level-only bug shape; already-correct itemized) plus one `even` expense, run the migration SQL, and assert exact cents per participant: the converted ones match the same expense saved through `saveExpenseAction`, the correct one and the `even` one are unchanged to the cent, and the 3-units-of-$10.00 case gives 334/333/333. Verify: passes with `POSTGRES_URL` set.
- [x] 3.3 In the same migration, recover `quantity` on item `percent` rows saved since `0002` (design decision 4b), and round the insert's weights exactly as `Math.round` does. Verify: `backfill-item-shares.integration.test.ts` seeds a pre-change per-unit expense (Alice 2, Bob 1, Carol none) and asserts units 2/1/0, unchanged cents, and identical weights after reopening; a 57-of-800 line gets the same weight as `buildItemShares`.

## 4. Read assignments from expense_shares (release 1)

- [x] 4.1 In `src/lib/queries.ts`, build each item's `participantIds` and `participantQuantities` in `getExpenses` from its item-level `expense_shares` rows (quantities only where non-null) and stop selecting `line_item_shares`. Verify: an integration test shows the receipt names and the editor quantities for a per-unit expense come from `expense_shares`, including Bob with no units.
- [x] 4.2 In `src/lib/ledger.ts`, remove the itemized branch of the no-shares fallback in `computeConsumption` and `computeParticipantBreakdown` so itemized expenses always take the per-item path; keep the `even` fallback. Verify: ledger unit tests cover an itemized expense with no shares (each item split across everyone, nets sum to zero) and existing ledger tests still pass unchanged.
- [x] 4.3 Check `src/app/(app)/e/[token]/page.tsx` and `src/app/(app)/e/[token]/expenses/[id]/edit/page.tsx` still compile against the unchanged `getExpenses` shape, with no copy changes. Verify: `pnpm build`, then in the running app edit a per-unit expense, change only the description, and see units and balances unchanged.

## 5. Release 1 checks

- [x] 5.1 Before deploying, run on production and record the result in the PR: `SELECT count(*) FROM expenses e WHERE e.split_mode = 'itemized' AND NOT EXISTS (SELECT 1 FROM expense_shares s WHERE s.expense_id = e.id AND s.line_item_id IS NOT NULL) AND EXISTS (SELECT 1 FROM line_items li JOIN line_item_shares lis ON lis.line_item_id = li.id WHERE li.expense_id = e.id)`. Verify: the count is in the PR's Testing Notes as the number of expenses whose balances move.
- [x] 5.2 Run `pnpm lint:ox && pnpm lint:format && POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test && pnpm build`. Verify: all pass, with integration tests running (not skipped).

## 6. Drop line_item_shares (release 2, separate PR after release 1 ships)

- [x] 6.1 Remove the `line_item_shares` inserts and deletes from `saveExpenseAction` / `updateExpenseAction` in `src/lib/actions.ts`, and `lineItemShares` plus its relations from `src/db/schema.ts`; run `pnpm db:generate` and commit the drop migration with it. Update tests that seed or assert `lineItemShares` (`delete-event.integration.test.ts` now checks `expense_shares` cascade), and remove `backfill-item-shares.integration.test.ts`: it re-runs migration `0011`, which reads the dropped table, and its job ended when `0011` ran. Verify: `grep -rn lineItemShares src` returns nothing and the integration suite passes.
- [x] 6.2 Update `AGENTS.md`: splits live in `expense_shares` only (remove the two-table note and the "read both" warning). Verify: the Architecture section names one table.
- [x] 6.3 Run `pnpm lint:ox && pnpm lint:format && POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test && pnpm build`. Verify: all pass, with integration tests running.

## Workflow follow-up

- Archive the change after the release 2 PR merges.
