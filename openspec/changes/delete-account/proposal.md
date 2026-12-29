# Proposal

## Why

Users can't delete their account (issue #199): the "Delete account" control on the account page is disabled, and the account-settings spec requires that. Tab ownership transfer (#198) has shipped, so an account that owns tabs can hand them over first.

## What Changes

- The "Delete account" control on the account page's "Your data" card is enabled. It opens a confirmation dialog that asks the person to type their username.
- Deletion is blocked while the account owns any tab. The page lists those tabs, linking each to its settings, and says to hand them over or delete them first.
- The database enforces the same rule: `events.owner_id` changes from `ON DELETE SET NULL` to `ON DELETE RESTRICT`, so a tab created while the deletion is in flight can't be left ownerless. A `23503` error from that constraint, and only that constraint, is mapped to the "owns tabs" message.
- Deletion runs in one transaction:
  - each participant linked to the account gets `name` set to the account's display name and `email` cleared;
  - each participant invited by the account's email (`email` with `invitedAt`) or by the account (`invitedUserId`) has its invitation cleared, so it becomes a plain guest;
  - `auth_tokens` for the account's email are deleted;
  - the `users` row is deleted, and the session cookie is cleared.
- Sessions, claims, Google identities, payment handles, and notification rows for the account cascade. `participants.userId`, `participants.invitedUserId`, `payments.recordedByUserId`, and `notifications.actorUserId` become null.
- Deletion is not tab activity: it does not call `touchEvent` or restart the auto-settle clock, an exception to the AGENTS.md rule for tab writes. It is allowed on a settled tab, since it moves no money.
- Payments recorded by the deleted account keep their amounts and balances. With no recorder, only the payer, if linked to an account, can edit or delete them, as the payments rules already allow. The history row shows no recorder.
- The privacy page says what deletion removes and what remains (guest names on other tabs, unlinked payments).

## Capabilities

### New Capabilities

- `account-deletion`: a signed-in user permanently deletes their own account. It requires owning no tabs and typing the username, and leaves other people's tabs and balances as they were.

### Modified Capabilities

- `account-settings`: the "Planned account settings are shown disabled" requirement drops the delete-account control and its "not available" scenario. The page's "Your data" card gains the enabled control through `account-deletion`.
- `events`: the "Event ownership" requirement states that a tab always has an owner, and that deleting the owner's account requires handing the tab over first.
- `payments`: the "Who can edit or delete a payment" requirement gains a scenario for a payment whose recorder's account was deleted.
- `privacy-policy`: a new requirement that the privacy page covers account deletion.

## Non-goals

- Data export and email change. Both stay disabled.
- A grace period, undo, or restoring a deleted account.
- Email or in-app notice of the deletion, to the person or to anyone on their tabs.
- Changing any balance, receipt, or payment amount, or renaming guests on other tabs beyond the display-name copy described above.
- Automatic ownership transfer. The owner hands over tabs first (#198); deletion never picks a new owner.
- Changing `canEditEvent` or the payer and recorder rules, beyond the recorder-null case.

## Impact

- Schema: `events.owner_id` foreign key changes to `RESTRICT`. The migration is generated with `pnpm db:generate` and committed in the same commit as the schema change.
- Server: a `deleteAccountAction` in `src/lib/account-actions.ts`, with the transaction in `src/lib/account.ts`. It reuses `getOwnedEvents` in `src/lib/queries.ts`. Participant rewrites skip `touchEvent`.
- UI: `src/components/account/data-card.tsx` (enable the control, list owned tabs) and a confirmation dialog built on `ui/modal` with `ui/field`.
- Copy: `src/content/en/account.ts` (dialog and owned-tab copy), `src/content/en/privacy.ts`, and account error codes (`/account?error=<code>`) with their copy in `src/content/en/account.ts`. The payment history already omits an unknown recorder, so it needs no copy change.
- Payments: `src/lib/payments-access.ts` should need no rule change; confirm during design.
- Docs: AGENTS.md states the touch-rule exception and the `ownerId` restriction.
- Tests: integration tests for the owned-tab block, the `23503` mapping, the transaction's effects, exact cent balances on every tab the account was on before and after, the invitation clearing, and the payments edit rule for a deleted recorder. `tab-settled.integration.test.ts` gets an entry that deletion succeeds on a settled tab without touching `lastActivityAt`.
