> Depends on `split-ux-redesign` being archived first: it introduces the
> `expense-weighted-shares` capability this change modifies.

## 1. Share editor extraction

- [ ] 1.1 Move `ShareEditorModal` out of `total-shares-panel.tsx` into its own module taking `{ amountCents, people, shares, onSave, onCancel }`
- [ ] 1.2 Rewire `TotalSharesPanel` onto it with no behaviour change
- [ ] Verify: "As a total" custom splits behave exactly as before (existing tests plus a manual check)

## 2. Item-level weights in the editor

- [ ] 2.1 Add per-assignee share state to `EditorItem` (`line-item-row.tsx`)
- [ ] 2.2 Add an "Adjust shares" control to `LineItemRow` that opens the shared editor scoped to the item amount, with a collapsed summary ("Equal" / "Custom")
- [ ] 2.3 Decide how custom weights and the quantity splitter interact (open question in design) and implement it
- [ ] 2.4 `buildShares` emits custom item weights by `itemIndex`
- [ ] 2.5 Run `checkTotalShares` per item in the editor and block Save with the matching message
- [ ] 2.6 (Optional) percent slider alongside the number input
- [ ] Verify: an item split "Alice $20 fixed, Bob Equal" on $30 saves and Bob owes $10 of it

## 3. Validation

- [ ] 3.1 `assertValidShares` validates item-level shares with `checkTotalShares` against the item amount, replacing the current type-and-positive-weight check
- [ ] 3.2 Store per-unit quantity splits so they sum exactly (amount shares via `allocateByWeights`, or a quantity column; settle the open question first)
- [ ] Verify: `share-rules.test.ts` covers item-level amount, percent, mix rejection, and exact quantity splits

## 4. One store for item assignment

- [ ] 4.1 Drizzle migration backfilling item-level `expense_shares` for itemized expenses that have none, from `line_item_shares` assignees and quantities
- [ ] 4.2 Test: net balances for every itemized expense are identical before and after the backfill
- [ ] 4.3 Switch `getExpenses`, `expense-hydrate.ts`, the edit page and `receipt-list` to read item assignees and weights from `expense_shares`
- [ ] 4.4 Keep writing `line_item_shares` for one release (rollback safety)
- [ ] 4.5 Follow-up release: stop writing and drop `line_item_shares`; remove the ledger's no-shares item fallback that reads `participantIds`
- [ ] Verify: editing an itemized expense with custom weights and changing only the description saves every weight back unchanged

## 5. Breakdown badges

- [ ] 5.1 Carry each person's weight type and value through `computeParticipantBreakdown` for both scopes
- [ ] 5.2 Render Equal / % / $ badges in `balance-breakdown.tsx`; copy in `src/content/en/event.ts`
- [ ] Verify: a "$10 fixed, rest Equal" expense shows the right badge per person

## 6. Wrap-up

- [ ] 6.1 `npm test`, `npm run lint`, `npm run lint:format`
- [ ] 6.2 Manual QA in a browser: itemized receipt with custom item weights, edit round trip, scan flow, settle-up
