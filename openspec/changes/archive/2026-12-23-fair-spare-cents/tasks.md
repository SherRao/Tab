# Tasks

## 1. Ledger

- [x] 1.1 In `src/lib/ledger.ts`, add the carry-aware allocation (BigInt fixed-point, integer weights, ties by tab order) and the single tab-wide pass ordered by expense id; make `computeConsumption` use it. Add tests to `src/lib/__tests__/ledger.test.ts` asserting exact cents for every scenario in `specs/balances/spec.md`, a negative gap, percent and per-unit weights, different subsets, a late joiner, and that shuffling input order changes nothing. Verify: `pnpm test ledger`.
- [x] 1.2 In `src/lib/ledger.ts` and `src/app/(app)/e/[token]/page.tsx`, make `computeParticipantBreakdown`, `directTransfers`, and the unlisted-cost amounts (replacing `unlistedAllocation`) read one shared pass that the page runs once. Update `ledger.test.ts` and `ledger-unlisted.test.ts`; assert breakdown and both settlement modes reconcile with nets on a multi-receipt tab. Verify: `pnpm test` and `pnpm build`.

## 2. Existing expectations

- [x] 2.1 Update the tests whose cents legitimately change (known: "itemized expense with no shares" in `ledger.test.ts` to 367/367/366; `tab-summaries.integration.test.ts` viewer -74 and friend 477; `expense-dates.integration.test.ts` 500/500/500; the overlapping group line in `item-shares.test.ts` to 334/333/333, a tie now broken by tab order), recomputing each by hand, and check the landing demo (`src/components/marketing/ledger-demo.tsx`) still reads correctly. Verify: with Postgres running, `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test` passes with no integration test skipped.
- [x] 2.2 Update the `src/lib/ledger.ts` entry in `AGENTS.md` with the tab-wide rounding rule. Verify: the entry matches the code.

## 3. Checks

- [x] 3.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`. Verify: all four pass.

## Workflow follow-up

- Before merging, compare the reported tab's balances before and after (needs the user's access) and confirm the size of the change.
- At archive, the "largest-remainder" wording in the `currency` and `expense-weighted-shares` specs should note the tab-wide carry.
