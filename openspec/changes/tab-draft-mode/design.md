# Design

## Context

Suggested transfers reach viewers through `components/event/your-move.tsx` and `payments-panel.tsx`, both fed by the event page. New payments go through `createPaymentAction` in `src/lib/actions.ts`, with access rules in `src/lib/payments-access.ts`. Notifications go through `notify` in `src/lib/notifications.ts`. See proposal.md - Why.

## Goals / Non-Goals

**Goals:** one stored flag, one server check, and reuse of the notification pipeline.

**Non-Goals:** a tab lifecycle model; any change to ledger math or `payments-access.ts`.

## Decisions

- **`events.draft boolean not null default false`.** The default covers existing tabs with no backfill. A status enum would leave room for "settled", but that feature isn't designed; converting later is a small migration.
- **Its own action, `setDraftAction`, not part of the settings form.** The form sends the wanted state, not a toggle, so a stale page can't flip it back. It has a side effect (notifications) and belongs where the owner sees the numbers. Owner-only, like other settings; non-owners get the existing `only_owner_can_change_settings` error. The update matches on owner id and the opposite flag value and uses `returning`, so a double submit notifies once.
- **Control lives in the "Your move" card**, which every signed-in viewer gets, so an owner who isn't a participant has it too. No settings page change.
- **Block in `createPayment`, after the access check**, with a new `ActionError` code `payment_tab_draft`. `payments-access.ts` stays about who may write a payment, not when. Edit and delete are not blocked.
- **`ledger.ts` is untouched.** `YourMove` and `PaymentsPanel` take an explicit `draft` prop. Passing them no transfers would make both say the viewer is settled. The settle count is zero on a draft, and the owner's claim-requests link stays.
- **`getParticipatingEvents` in `queries.ts` must select `draft`**, since it names its columns; `TabListEvent` gains it too.
- **New notification type `tab_ready`.** The `type` column is unconstrained text and the existing check already requires `event_id`, so no constraint change. Category `payments` (no new settings row; its hint is reworded). `notificationPath` sends it to `?view=settle`.
- **Recipients** are the linked, non-actor participants in the transfers the page would show (`simplifyDebts` or `directTransfers`, from `ledger-input.ts`), picked by a pure helper. Net balance alone would miss someone at zero who still pays and is paid. No amount is stored or sent.
- **Back to draft marks the tab's `tab_ready` rows read**, like `markClaimNotificationsRead`, so no stale "ready" stays unread. No de-duplication: someone who acts from the email and never opens the bell would otherwise not hear again.
- **Failures after the flag is saved are caught and logged**, including the recipient lookup, as `notify` does. A retry would be a no-op, so the action must not fail there.
- **`ui/draft-tag`** is shared by the event header and `tab-list`.

## Risks / Trade-offs

- [Money that really moved can't be recorded on a draft] → the owner marks the tab ready, or it is recorded later.
- [Flipping back and forth emails people each time] → accepted; only the owner can trigger it.
- [Editing an existing payment can raise its amount on a draft] → kept, so mistakes can be corrected.
- [`/tabs` and balance rows still say "owe" on a draft] → the Draft tag and "not final" note cover it.
- [A payment submitted while the owner switches to draft may still save] → accepted; it is a real record and stays editable.

## Migration Plan

`pnpm db:generate` adds the column; the deploy's `db:migrate` applies it. Rolling back the code leaves an unused column, and drafts simply show as ready.
