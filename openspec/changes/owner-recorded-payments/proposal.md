# Proposal

## Why

Today only the payer can record a payment: the "from" side always comes from the
viewer's linked participant. That leaves two common cases with no way through:

- A **guest or invited participant who never signs in** can't record anything,
  so their debt stays on the ledger and the tab never shows as settled.
- The **owner is paid in person** (cash, e-transfer) and can't mark it, even
  though the payment changes the owner's own balance.

The owner already has the other restricted writes (deleting the event,
approving claims), so they're the natural person to fill these gaps. The
change has to keep the guarantee that nobody can change a linked user's
balance without that user doing anything.

## What Changes

- The event owner can record a payment **from any participant to the owner's
  own participant**. The owner is confirming money they received.
- The event owner can record a payment **between any two participants when the
  payer is unlinked** (participant state `guest` or `invited`).
- Every other payment stays payer-only. In particular, the owner still can't
  record a payment from a linked participant to someone other than the owner.
- Payments store **who recorded them** (`recorded_by_user_id`). The history row
  shows "recorded by {name}" when the recorder is not the payer.
- Editing and deleting a payment is allowed for **the payer** (the viewer
  linked to the "from" participant) or **the user who recorded it**, but only
  while the recorder still has authority for that payment under the rules
  above. If a guest payer later claims their participant, the claimed user gets
  edit/delete too.
- The payment editor gains a **"From" picker** for the owner, limited to the
  participants they're allowed to record for. "Mark as paid" appears on
  settle-up rows the owner can record.
- Schema: new nullable `payments.recorded_by_user_id` column (FK to `users`,
  `ON DELETE SET NULL`). Existing rows stay `NULL` and mean "recorded by the
  payer".

## Non-goals

- No pending or receiver-confirmed state. Payments still apply to the ledger
  immediately.
- No new rights for anyone other than the owner. A participant who isn't the
  owner can still only record payments they made, even ones where they're the
  recipient.
- No notifications (email or otherwise) when the owner records a payment.
- No change to who can view payment history, or to the ledger math.
- No co-owner or delegated-admin roles.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `payments`: "Only the payer can log a payment" becomes "Who can record a
  payment" and covers the owner's two cases. Edit/delete rights extend to the
  recorder. Payment history shows who recorded a payment when it wasn't the
  payer. "Record a payment" no longer says the sender is always the viewer.

## Impact

- `src/db/schema.ts` + a new migration in `drizzle/` (one nullable column).
- `src/lib/actions.ts`: `createPaymentAction`, `updatePaymentAction`, and
  `deletePaymentAction` gain an optional `fromParticipantId` input and a new
  authorization helper in place of `requirePayerParticipant`.
- `src/lib/payments-access.ts` (new): pure rules for who may record or modify a
  payment, shared by the server actions and the UI.
- `src/components/event/payments-panel.tsx`,
  `src/components/payment/payment-editor.tsx`, and
  `src/app/(app)/e/[token]/page.tsx` (passes owner and participant state
  down).
- `src/content/en/payment.ts` and `src/content/en/event.ts` (new copy).
- `AGENTS.md`: update the access-tier note on payment records.
- Integration tests in `src/lib/__tests__/payments-actions.integration.test.ts`,
  plus unit tests for the new access helper.
