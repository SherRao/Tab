# Tasks

## 1. Money rules

- [x] 1.1 (same commit as 1.2) `src/lib/ledger.ts`: split a positive itemized leftover by total-level shares, count it toward subtotals, allocate in the design's order, fall back to today's path, and report it in a new field on splits and breakdowns (and the card's `unlistedParticipantIds`). Verify: new `ledger-everything-else.test.ts` cases assert the spec's exact cents; existing `ledger*.test.ts` pass unchanged.
- [x] 1.2 `drizzle/`: custom migration (`pnpm db:generate --custom`) deleting total-level `expense_shares` rows of itemized expenses. Verify: `pnpm db:migrate` against local Postgres; balances of a seeded itemized receipt are unchanged.
- [x] 1.3 `src/lib/share-rules.ts`, `actions.ts`, `action-errors.ts`: validate line and leftover shares; require the leftover field on itemized payloads. Verify: `share-rules.test.ts` covers each scenario; a payload without the field is refused; integration tests run with `POSTGRES_URL`.

## 2. Editor state

- [x] 2.1 `src/lib/item-shares.ts`, `expense-hydrate.ts`, `queries.ts`: one split value (people, groups, mode, values) to and from share rows for receipt, line, and leftover, including "Everyone" and "In proportion". Verify: round-trip unit tests for every kind, untouched legacy unassigned lines, a zero leftover, Everyone after a join, quantity-1 and under-assigned units, and percent rows without units.
- [x] 2.2 New `src/lib/receipt-preview.ts`: draft plus the tab's ledger input to per-person cents. Verify: unit test shows the preview equals `computeConsumption` after saving, new and edited.

## 3. UI

- [ ] 3.0 New `src/components/ui/info-badge.tsx`, copy in `src/content/en/`. Verify: opens by hover, keyboard focus, and tap; its text is read by a screen reader. (Hover, focus, and emulated tap checked; still to do: a real screen reader.)
- [x] 3.1 `src/components/expense/split-picker.tsx` and `item-line.tsx` (replacing `line-item-row.tsx`, `total-shares-panel.tsx`); copy in `src/content/en/expense.ts`. Lines with no amount get the info badge. Verify: each share kind and group create/edit work in `pnpm dev`; the badge shows and clears with the amount.
- [x] 3.2 `expense-editor.tsx`, `new-expense-flow.tsx`, `draft-initial.ts`: total-first flow, Everything else, discount note, listed-items state; remove `split-mode-selector.tsx`. Verify: update or replace `receipt-editor-flow.test.ts`, `expense-hydrate.test.ts`, the `flow`, `groups-flow` and `expense-split-mode` integration tests, and the `expense-editor*`, `line-item-row`, `share-state` and `total-shares-panel` tests in `components/expense/__tests__/`; manual new, edit, and scanned-draft passes.
- [x] 3.3 `claim-tiles.tsx` and `share-summary.tsx`; new and edit pages pass avatars, colors, and ledger input, in the two-column layout; lines that can't be claimed say why. Verify: the reason shows on a custom and a group line; screenshots at 390px and 1200px; keyboard-only pass; 12 people on a phone.
- [x] 3.4 `receipt-list.tsx`, `balance-breakdown.tsx`, `src/content/en/event.ts`: drop mode labels and `split-mode-label.ts`, show Everything else, badge the items of whole-split receipts (also in the editor's listed-items state). Verify: event page tests pass and the wine receipt reads as specified.

## 4. Wrap-up

- [x] 4.1 `AGENTS.md`: update the expense components and `ui/` primitives, the leftover rule, and new lib files. Verify: every file it names exists.
- [x] 4.2 Integration check. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`, then `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build` all pass.

## Workflow follow-up

- Archive the change after the implementation PR merges.
