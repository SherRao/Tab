# Proposal

## Why

Tab says who pays whom but not how to pay them, so people ask for payment details outside the app. The "Payment handles" control on the account page is disabled (GitHub issue #203).

## What Changes

- A signed-in user can save how they like to be paid: pick a service (Interac e-Transfer, PayPal, Venmo, or Other) and type the handle. One handle per service; "Other" also takes a service name.
- Each handle is checked against its service's format. Card numbers are rejected, and the field warns against bank and card numbers.
- On a tab, a signed-in viewer sees a recipient's handles beside each suggested transfer the viewer pays, as text with a copy button. Nobody else receives them.
- The privacy page describes handles and who sees them.

## Non-goals

- Pay links, amount prefill, or any call to a payment service.
- Verifying that a handle belongs to the user.
- Handles for guests or invited people without an account, or the tab owner seeing handles on their behalf.
- Handles in emails, notifications, payment history, or the admin API.
- A per-tab sharing switch.

## Capabilities

### New Capabilities

- `payment-handles`: saving, validating, removing, and showing payment handles.

### Modified Capabilities

- `account-settings`: payment handles is no longer a planned, disabled control.
- `privacy-policy`: the page covers payment handles.

## Impact

- Schema: new `payment_handles` table and a migration.
- `src/lib/` (rules, account writes, queries), the account page, the event page's two settle-up lists, and account, event, and privacy copy.
- No new dependencies.
