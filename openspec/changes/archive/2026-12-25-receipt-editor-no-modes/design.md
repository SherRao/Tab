# Design

## Context

`expenses.split_mode` is `even` (total-level `expense_shares` rows) or `itemized` (rows scoped to line items). On an itemized receipt, total minus lines, tax, and tip is spread in proportion to subtotals, and total-level rows are ignored. `even` receipts may also carry line items (a scan switched to "As a total"), which show on the card but don't affect the split.

## Goals / Non-Goals

**Goals:** one flow in the UI; no balance changes on existing receipts; reuse the current storage.

**Non-Goals:** see proposal.md.

## Decisions

**Keep `split_mode`, derive it.** No items saves `even`; items save `itemized`, except a stored whole split with listed items, which stays `even` until "split by item". Removing the column would mean a data migration and ledger rewrite with no user-visible gain.

**Everything else is total-level rows on an itemized receipt.** Its amount is always computed (total − lines − tax − tip), never stored. The rows are written even while the leftover is zero or less, so the choice isn't lost when the total changes later. With rows and a positive leftover, the ledger allocates lines, leftover, tax, then tip, and the leftover counts toward subtotals. Otherwise it keeps today's order (lines, tax, tip, gap) exactly, because carried rounding makes order change cents. "In proportion" is no rows.
- Alternative, a stored line item with a flag column: needs a migration, and its amount goes stale when the total changes.
- A custom migration deletes total-level rows on itemized expenses first. They are ignored today, and would start to count.

**Old leftovers stay proportional.** A receipt saved without leftover rows opens with Everything else set to **In proportion**, so saving it unchanged moves nothing. New receipts, scanned ones included, default to **Everyone**. A scanned service fee that wasn't read as a line is therefore split equally unless someone picks In proportion.

**"Everyone" stores explicit rows** for the people on the tab at save time, as a whole-receipt split and a scan do today. It reads Everyone only while equal rows cover exactly the current people; after someone joins it lists names. The editor keeps the loaded rows of any split the user didn't touch, so a line with no rows stays live (later joiners included, event warning kept).

**Everything else inherits.** Adding the first item moves the whole-receipt split to the leftover, and removing the last item moves it back. A scan has no earlier split, so it starts at Everyone.

**Explanations work without hover.** One small info-badge primitive in `components/ui/` opens on hover, focus, and tap, since phones have no hover. It marks items that change nothing and says why a line can't be tapped while claiming; such lines use `aria-disabled`, not `disabled`, so they still receive the event. The prototype shows neither.

**Selection rule.** With Everyone selected and equal shares, tapping a name selects only that person; removing the last name returns to Everyone.

**Tap to claim never discards detail.** Lines with a group, units, or a custom split are shown but not tappable there.

**Lines with custom shares** reuse `checkTotalShares` against the line amount. Percents on a line must total 100 unless its rows carry unit counts (unit rounding gives 9999). `queries.ts` must return each line's weight types, not only ids and units.

**Items on a whole-split receipt are preserved.** The editor shows the whole split with the items listed as not used, and a button to split by item. Saving without pressing it keeps mode and items.

**Share preview uses the tab-wide pass.** The page passes the tab's ledger input to the editor, which runs `computeConsumption` with the draft in its entry position, so cents match the saved result. Those are amounts the editor's user can already see; access is unchanged.

**Old editors are refused.** An update replaces every share row, so a tab opened before the deploy would erase a leftover split. Itemized payloads carry a required leftover field ("proportional" included); without it the action returns a "reload the page" code.

**Units stay advisory.** Under-assigned units warn and save, as today.

**Preview details.** Draft lines need unique synthetic ids, since the ledger matches shares by line id, and the preview uses the editor's live groups. The leftover gets its own field in splits and breakdowns; `otherExtrasShareCents` keeps meaning the proportional gap.

**Fixed amounts stored with percents.** The old editor could save both in one split, but the picker sets one kind per split. Such a split loads as a custom split that saves back unchanged, with a note saying so, until someone picks people or a kind.

**The specs win over the prototype,** which has no In proportion option or listed-items state, blocks under-assigned units, and lets claiming rewrite custom lines.

**UI reuse.** `Avatar`, `PersonChip`, `personColors`, `MoneyInput`, `Modal` (groups), `Notice`, `leader-dots`, `receipt-card`. New in `components/expense/`: split picker, collapsed line, claim tiles, share summary. `split-mode-selector`, `total-shares-panel`, and `split-mode-label` go. Both editor pages use the `max-w-6xl` frame with a two-column grid at `lg`; below that the summary is a sticky bottom bar.

## Risks / Trade-offs

- Rolling back after release: old code ignores leftover rows, so those receipts revert to proportional → revert forward, not by redeploying, once such receipts exist.
- A tab left open across the deploy must reload before saving an itemized receipt, and loses its unsaved edits.
- A receipt entered elsewhere while editing can move a preview cent → the saved ledger is authoritative.
- Large groups make the phone bar tall → it wraps, then scrolls.

## Migration Plan

Ship the data migration with the code; `db:migrate` runs on deploy. Check preview's database before `/preview`.
