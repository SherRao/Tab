# Design

## Context

`allocatePositive` in `src/lib/ledger.ts` does largest-remainder rounding with ties broken by position, and every call is independent. Itemized receipts call it once per line and once each for tax, tip, and the gap, so bias also compounds inside one receipt. `computeConsumption`, `computeParticipantBreakdown`, `directTransfers` (one expense at a time), and `unlistedAllocation` (one expense) each allocate on their own.

## Goals / Non-Goals

**Goals:** one tab-wide allocation that every consumer reads; exact arithmetic.

**Non-Goals:** see proposal.md.

## Decisions

### Carry each person's rounding error

Keep, per participant, `carry` = cents given minus exact share, summed over every weighted split so far. For a split, floor each exact share, then give the spare cents to those with a non-zero fraction and the lowest `carry - fraction`; ties go to the person earlier in the tab's participant order (not share-row order, which follows the order assignees were tapped). Then add `given - exact` to `carry`. With an empty carry this is largest-remainder, so a single split changes only where a tie was listed in a different order from the tab. Negative amounts (a discount gap) keep the current mirroring: allocate the magnitude, giving spare cents to the highest `carry + fraction`, and add the signed difference. For tax, tip, and gap, "exact share" is relative to the rounded item subtotals.

Weights are integers: a percent share weighs its basis points and an equal share 10000 (today's `weightValue / 10000` cannot become a BigInt).

`carry` is BigInt fixed-point in units of 10^-12 cent, compared after rounding to 10^-6 cent so truncation does not break true ties. No floats in the carry, no new dependency. Use `BigInt()` calls, not `1n` literals (target ES2017).

Exact rationals were rejected: subtotal denominators keep growing, and a prototype took 2.3 s for 10 people and 200 receipts against 3 ms today.

Alternatives:

- Count spare cents and give the next to the lowest count. It ignores the size of the fraction and lets someone who joins late take every spare cent until caught up.
- Round once on tab totals. Fairest, but per-line breakdown cents would no longer add up.
- Seed by expense id to rotate. Simple but only fair on average.

### One pass over the tab

A single internal function walks expenses sorted by `id` (expenses without one keep their given order), lines in their given order, then tax, tip, gap, and returns per-expense results: each line's cents and each person's tax, tip, gap, and total. `computeConsumption` sums them and exposes them; the breakdown, `directTransfers`, and the unlisted-cost amounts read them. `itemSubtotals` and `unlistedAllocation` re-allocated a single expense in isolation, so they are removed; the page reads the gap from the receipt's entry in the pass result. Result order for display stays the caller's (purchase date) order.

`allocateByWeights` and `equalSplit` keep their behaviour when no carry is passed. The event page runs the pass once; the breakdown, `directTransfers`, and the unlisted-cost amounts take that result rather than re-running it.

### Order by entry, not purchase date

Required by "Purchase dates never affect money". Adding a receipt never changes earlier receipts' cents.

No schema change and no change to who can read or write anything.

## Risks / Trade-offs

- [Existing balances move by the accumulated bias; settled tabs show residuals] → Needs the user's confirmation before merge. No migration.
- [A person's running error can slightly exceed 1 cent when splits involve different subsets] → Each single share stays within 1 cent.
- [Editing or deleting a receipt shifts cents on later ones] → Bounded to rounding cents; stated in the proposal.
- [`directTransfers` could drift from nets] → It reads the shared pass; the reconciliation test covers both modes.
- [Fairness is greedy, not optimal, when splits involve different subsets] → Each share still stays within 1 cent of exact.

## Migration Plan

Deploy normally. Rollback is reverting the commit, since nothing is stored.
