# Design

## Context

`participant_claims` has a unique index on pending (participant, requester)
pairs. Nothing limited one requester to one participant per event.
`linkAccountToParticipant` already refuses a second link on approval.

## Decisions

### Enforce in a transaction that locks the requester

`requestClaimAction` locks the requester's `users` row, looks for a pending
claim on one of the event's unlinked participants, and inserts only if there
is none. A claim on someone since linked to another account can't succeed, so
it doesn't count. The lock makes two simultaneous requests run one after the
other. *Alternative:* a partial unique
index on (event, requester). Rejected because claims don't store an event id,
so it needs a new column, a backfill, and a cleanup of existing duplicates.

Repeating a request for the same guest stays a no-op. A request for a
different guest redirects with `?claimError=claim_pending`.

### A dialog, not `window.confirm`

The consequences need a few sentences and the guest's name, so the button
opens the shared `Modal`. Cancel has the initial focus, so a stray Enter
doesn't send the claim.

## Risks / Trade-offs

- [A wrong pending claim blocks the right one until the owner denies it] →
  The dialog is there to prevent it; withdrawing can be a later change.
