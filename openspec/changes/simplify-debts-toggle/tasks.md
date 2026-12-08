# Tasks

## 1. Schema

- [x] 1.1 Add `simplifyDebts: boolean("simplify_debts").notNull().default(true)` to `events` in `src/db/schema.ts`, run `pnpm db:generate`, and commit the new SQL in `drizzle/` in the same commit. Verify: the generated SQL is a single `ALTER TABLE "events" ADD COLUMN "simplify_debts" boolean DEFAULT true NOT NULL`, and `pnpm db:migrate` applies cleanly to a local database that already has events.

## 2. Ledger: direct transfers

- [x] 2.1 Add `directTransfers(participants, expenses, groupMemberLookup, payments)` to `src/lib/ledger.ts` per design decision 1 (per-expense `computeConsumption`, payments subtracted pairwise, netted per pair, sorted by amount desc then ids). Verify: `pnpm build` type-checks.
- [x] 2.2 Add unit tests in `src/lib/__tests__/ledger.test.ts` covering each "Direct settlement" scenario in the spec with exact cents: chain not collapsed (A→B 1000, B→C 1000), mutual netting (A→B 600), remainder (B pays 1000 split A,B,C → A→B 334, C→B 333), payment reduces the pair's debt (A→B 600), payment to a non-creditor (C→A 500), and all-settled returns `[]`. Verify: `pnpm test src/lib/__tests__/ledger.test.ts` passes.
- [x] 2.3 Add a reconciliation test: on a mixed fixture (itemized with tax/tip, even with custom weights, a group share, an unassigned item, and two payments), for every participant, the sum of incoming minus outgoing `directTransfers` amounts equals `computeNetBalances`, and the same holds for `simplifyDebts`. Verify: `pnpm test` passes.

- [x] 2.4 Cancel loops in `directTransfers` (`src/lib/ledger.ts`) per design decision 1 step 4, and add tests in `src/lib/__tests__/ledger.test.ts` for the "Direct settlement cancels loops" scenarios: paying the simplified suggestion (B paid 1000 for A, C paid 1000 for B, A pays C 1000) returns `[]`, and a partial loop (A→B 1000, B→C 600, C→A 400) returns A→B 600 and B→C 200. Re-run the reconciliation test. Verify: `pnpm test src/lib/__tests__/ledger.test.ts` passes.

## 3. Owner-only setting action

- [x] 3.1 In `src/lib/event-errors.ts`, add the `"settings"` slot to `eventErrorPath` and map `only_owner_can_change_settings` → `settingsOnlyOwner`. Add `errors.settingsOnlyOwner` to `src/content/en/event.ts`. Extend `src/lib/__tests__/event-errors.test.ts`. Verify: `pnpm test src/lib/__tests__/event-errors.test.ts` passes.
- [x] 3.2 Add `setSimplifyDebtsAction(formData)` to `src/lib/actions.ts`: `requireSession()`, load the event by token, redirect non-owners with `eventErrorPath(token, "settings", "only_owner_can_change_settings")`, otherwise update `events.simplifyDebts` and `revalidatePath`. Verify: `pnpm build` passes.
- [x] 3.3 Add `src/lib/__tests__/simplify-debts-setting.integration.test.ts`: a new event defaults to `simplifyDebts = true`, the owner can set it to false and back, and a non-owner's attempt leaves it unchanged. Mock session/redirect the same way `delete-event.integration.test.ts` does. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test` passes with the integration tests running (not skipped).

## 4. Event page UI

- [x] 4.1 Add copy under `event.payments.mode` in `src/content/en/event.ts`: label, on/off status, a one-line description of each mode, turn-on/turn-off button text, and pending text. Verify: `src/content/__tests__` passes.
- [x] 4.2 Create `src/components/event/settle-mode-toggle.tsx` (server component): status line for everyone, plus a form with a hidden token and the target value posting to `setSimplifyDebtsAction` through `ui/submit-button` (`btn-ghost`), rendered only for the owner. Verify: `pnpm lint:ox` and `pnpm build` pass.
- [x] 4.3 Add a `modeControl?: React.ReactNode` prop to `src/components/event/payments-panel.tsx` and render it under the "Settle up" heading. Verify: `pnpm build` passes.
- [x] 4.4 In `src/app/(app)/e/[token]/page.tsx`, move `ledgerParticipants` above the transfer computation, pick `simplifyDebts(nets)` or `directTransfers(...)` from `event.simplifyDebts`, accept the `settingsError` search param in `resolveEventError`, and pass `<SettleModeToggle>` as `modeControl`. Verify: in `pnpm dev`, on a tab with a chain (B paid for A, C paid for B), the owner toggles off → two direct transfers. Toggling on → one transfer A→C. A second signed-in non-owner sees the status but no button. A signed-out viewer sees the status only.
- [x] 4.5 Update `AGENTS.md`: list `settle-mode-toggle` among the `event/` components and mention the simplified-payments setting in the access-tier list (owner-only). Verify: the diff of `AGENTS.md` mentions both.

## 5. Final checks

- [x] 5.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the integration suite against local Postgres. Verify: all pass, and the integration tests are reported as run, not skipped.

## Workflow follow-up

- After the implementation PR merges, run `/opsx:archive` to sync the `balances` delta into `openspec/specs/`.
