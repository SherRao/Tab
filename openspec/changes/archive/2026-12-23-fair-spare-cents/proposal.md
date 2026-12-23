# Proposal

## Why

Each line item and receipt is rounded on its own, and the spare cent goes to whoever is listed first, so the same people pay it every time. A tab that should split evenly shows gaps that grow with every receipt (e.g. 7470 / 7468 / 7468 cents where 7469 / 7469 / 7468 is possible), and users read it as a bug.

## What Changes

- Rounding is carried across the whole tab: a spare cent goes to whoever is furthest behind their exact share so far; ties go to whoever is listed first on the tab.
- Receipts are counted in the order they were entered, never by purchase date.
- Balances, breakdowns, the unlisted-cost split, and both settlement modes use one allocation.
- Applies to existing tabs. Balances are derived, so accumulated bias is undone at once: long itemized tabs can move by a dollar or more per person, and a settled tab can show a residual that size. (The first approval assumed a cent or two; confirm before merging.)
- Editing or deleting a receipt may move spare cents on receipts entered after it.

## Non-goals

- No schema change, stored allocations, or per-tab opt-in.
- No change to fixed-amount shares, payments, debt simplification, or any UI or copy.
- No correction of residuals left on already-settled tabs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `balances`: how rounding cents are assigned across a tab.
- `expenses`: the purchase-date remainder scenario, whose numbers change.

## Impact

`src/lib/ledger.ts`, its caller `src/app/(app)/e/[token]/page.tsx`, and ledger tests. `tab-summary.ts` and the landing demo use `computeNetBalances` and pick up the rule unchanged. No new dependency.
