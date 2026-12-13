# Proposal

## Why

On the Balances list, a signed-in viewer who isn't on the tab can click
`Claim "Dana" as me` under every guest, and each click sends a request at
once. Approval hands over that guest's balance, receipts, and payments, so a
stray click matters, and one person can only ever be one participant.

## What Changes

- A person can have **one pending claim per tab**. While it waits, no other
  guest on that tab can be claimed, in the UI or through the server action.
- A denied claim doesn't count, so someone who picked the wrong guest can ask
  for the right one. The row says the claim was turned down.
- Claiming asks **"Are you sure you're Dana?"** in a dialog that explains what
  approval does, before anything is sent.

## Capabilities

### New Capabilities

- `participant-claims`: who can claim a guest, the confirmation, and the limit
  of one claim per tab. This behavior had no spec of its own.

## Non-goals

- Withdrawing a pending claim, or unlinking an account after approval.
- A confirmation on the owner's Approve button.
- Cleaning up multiple pending claims made before this change. The owner can
  still deny them, and only one can ever be approved.

## Impact

- `requestClaimAction`, the claims query, the Balances list, a new
  `claim-button` component, and event copy. No schema change or migration.
