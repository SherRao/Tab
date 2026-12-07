## Context

After `split-ux-redesign`, an itemized expense stores item-level weights in
`expense_shares` (scoped by `lineItemId`) **and** item assignees plus
per-person quantities in `line_item_shares`. The ledger reads `expense_shares`
and falls back to `line_item_shares` only for expenses with no shares at all.
The editor and receipt list read `line_item_shares`. The editor's quantity
splitter turns quantities into rounded percent weights.

`src/lib/share-rules.ts` already holds the total-level rules (`checkTotalShares`)
shared by the editor and the save/update actions.

## Goals / Non-Goals

**Goals:**
- Equal / Percent / Amount weights per person per line item, in the editor and
  the ledger.
- One validator for total-level and item-level scopes.
- One store for item assignment (`expense_shares`), with old data backfilled.

**Non-Goals:**
- Changing how tax, tip and other extras are allocated (still proportional to
  pre-tax subtotals).
- Allowing percent mixed with equal. It stays rejected in both scopes; changing
  that means changing what equal weights mean in the ledger, which would move
  existing balances.
- Groups inside line items. Groups stay a whole-expense concept.

## Decisions

**Share editor is extracted, not duplicated.** `ShareEditorModal` moves to its
own module and takes `{ amountCents, people, shares, onSave }`. The total panel
and the line-item row both use it. The alternative, a second item-specific
modal, would drift from the total-level one the way the breakdown's tax math
once drifted from the ledger's (split-ux-redesign 2.11).

**Item validation reuses `checkTotalShares` with the item amount as the total.**
Same rules, same messages, so a person sees identical behaviour in both scopes.

**Proposed: quantity splits are stored as `amount` shares** (still an open question, see below).
Converting quantities to cents with `allocateByWeights(itemAmount, quantities)`
gives exact amounts that sum to the item and pass strict validation, and the
ledger already handles amount shares. The cost is that editing the item amount
later must re-derive them from the stored quantities, which is why
`line_item_shares.quantity` (or an equivalent) has to survive until quantities
have a home in `expense_shares`.

**Migrate in two releases.** Release 1 backfills item-level `expense_shares` for
itemized expenses that lack them (equal weights from `line_item_shares`
assignees, or quantity-derived weights where quantities exist), switches all
reads to `expense_shares`, and keeps writing both tables. Release 2 stops
writing and drops `line_item_shares`. That way a rollback after release 1 still
has both tables intact.

## Risks / Trade-offs

- [Backfill changes balances] → The backfill must reproduce what the ledger's
  no-shares fallback computes today. Test: for every itemized expense, net
  balances before and after the backfill are equal to the cent.
- [Per-item modals make the editor heavier on long receipts] → The control is
  collapsed by default and only shows the current split summary
  ("Equal", "Custom") until opened.
- [Quantity stored as derived amounts] → If the item amount changes, the editor
  must recompute from quantities, not scale the stored cents.

## Open Questions

- Where do per-unit quantities live once `line_item_shares` is gone: a
  `quantity` column on `expense_shares`, or `amount` shares re-derived on load?
- Should an item with custom weights still allow the quantity splitter, or does
  choosing one clear the other?
- Is the percent slider (old task 5.8) still wanted?
