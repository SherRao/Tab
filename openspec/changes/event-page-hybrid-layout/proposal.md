# Proposal

## Why

The event page's right column stacks Your balance, Balances, Claim requests, Settle up, and
Groups. It grows with every person and every payment, so reaching Settle up or Groups means
scrolling past everything above it. On a phone the column also sits below every receipt, so the
viewer's own balance is the last thing they reach.

## What Changes

- Balances, Settle up, and Groups share one card with three tabs, and only the selected one
  shows. Their contents look and work as they do now; the tabs take the place of the three
  headings.
- The selected tab is in the URL (`?view=balances|settle|groups`). Balances is the default.
  Settle up and Groups show a count.
- **Your move** replaces the "Your balance" card. Under the balance sentence it lists every
  suggested transfer the viewer is part of, paying or being paid, each with "Mark as paid".
- The card no longer says "You're all settled" while a suggested transfer still involves the
  viewer, which can happen today when simplified payments is off.
- On phones, Your move comes before the receipts. On wide screens it stays at the top of the
  right column.
- Claim requests stay a separate card, above the tabs. Your move gives the owner a link to it.

## Non-Goals

- Restyling or shortening balance rows, transfer rows, payment history, or the Groups intro.
- A sticky column, or a bottom bar or sheet on phones. On phones the tabs stay below the
  receipts.
- Changes to money math, payment access, server actions, or the schema.
- Changes to the `/tabs` list, which keeps showing net balances only.

## Capabilities

### New Capabilities

- `event-dashboard`: how the event page arranges its sections: the tabs, their URL state and
  counts, and the order on narrow screens.

### Modified Capabilities

- `viewer-summary`: the summary lists the viewer's transfers in both directions, and "settled"
  means no transfer involves them.
- `payments`: payment history shows with the suggestions on the Settle up tab, not on every view
  of the event page.
- `events`: the `/tabs` balance requirement names the "Your balance" card, which is gone. It now
  refers to the viewer's net balance on the event page; the list itself doesn't change.

## Impact

- `src/app/(app)/e/[token]/page.tsx`: arranges the sections.
- `src/components/event/`: new `event-tabs`, `your-move`, and `person-name`; `viewer-summary`
  is removed; `balance-list` and `payments-panel` stop drawing their own card and heading.
- `src/components/payment/`: new `mark-as-paid-button`.
- `src/components/ui/section-card.tsx`: an optional `id`.
- `src/lib/`: new `event-view` and `viewer-transfers`.
- `src/content/en/event.ts` and `AGENTS.md`.
- `openspec/changes/notifications/`: its payment link changes to `?view=settle`.
