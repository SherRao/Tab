# Design

## Context

The account page's "Your data" card (`src/components/account/data-card.tsx`) renders the "Delete account" control as a disabled button. Ownership lives in `events.ownerId`, which is `ON DELETE SET NULL` today (`src/db/schema.ts`, migration `drizzle/0000`). Participants link to accounts through `participants.userId` and invite them through `participants.invitedUserId` or `participants.email` with `invitedAt`. Payments carry `recordedByUserId`, and `canModifyPayment` in `src/lib/payments-access.ts` already treats a null recorder as "not the recorder", so a deleted recorder needs no rule change. See proposal.md for the motivation and the decisions taken.

The owner list already exists: `getOwnedEvents` in `src/lib/queries.ts`. Account writes live in `src/lib/account.ts` and their server actions in `src/lib/account-actions.ts`, and they act only on the session user's row.

## Goals / Non-Goals

**Goals:**
- One server action that deletes the signed-in account, with the owned-tab check and the transaction in `src/lib/account.ts`.
- The database refuses to delete an owner, so the check holds under concurrency.
- Exact-cent balances unchanged on every tab the account was on.

**Non-Goals:**
- Export, email change, grace periods, or deletion notices (see proposal.md).
- Any change to `canModifyPayment`, `canEditEvent`, or the claim flow.

## Decisions

**Owned-tab check first, then the database as backstop.** `deleteAccount` reads `getOwnedEvents(userId)` before the transaction and returns `owns_tabs` with the list when it's non-empty, so the UI can name the tabs. The `RESTRICT` foreign key is the real guarantee: a tab inserted between the read and the delete makes the delete fail with `23503`. Alternative: rely on the check alone. Rejected, because the issue's requirement is that no tab can be orphaned under a race.

**Map `23503` by constraint name.** The mapping checks `constraint_name === "events_owner_id_users_id_fk"`, the same way `isUniqueViolation` checks `users_username_unique`. Matching only the code would turn any other foreign-key failure into the "owns tabs" message.

**One transaction, ordered before the delete.** The steps run in this order, because the foreign keys that null columns on delete would otherwise hide what needed clearing:
1. Set `name` to the display name and `email` to null on participants where `userId` is the account.
2. Clear `invitedAt`, `email`, and `invitedUserId` on participants invited by the account's id, or by its email with `invitedAt` set, so each becomes a guest (`participantState` reads guest once `email` and `invitedUserId` are both null).
3. Delete `auth_tokens` where `email` is the account's email.
4. Delete the `users` row. The cascades and set-nulls listed in the proposal run here.

Alternative: rely on the set-null foreign keys for step 2. Rejected: `invitedAt` and `email` have no foreign key, so they would stay behind as an invitation with no account.

**Deletion does not call `touchEvent`.** The participant rewrites in steps 1 and 2 are not activity, so they skip `touchEvent` and leave `lastActivityAt` alone. This is the exception to AGENTS.md's touch rule, and AGENTS.md gets a sentence saying so. Alternative: touch every tab. Rejected by the decision recorded in the proposal: a person leaving shouldn't keep other people's tabs open.

**Settled tabs are allowed.** `requireEditableEvent` refuses settled tabs for money-moving writes. Deletion doesn't move money, so it calls the access check only, not `requireEditableEvent`. `tab-settled.integration.test.ts` gets an entry that asserts this.

**Session end is the cascade plus a cookie clear.** Deleting the user removes its sessions. The action clears the `tab_session` cookie (`src/lib/session-cookie.ts`) and redirects to the landing page, so the browser isn't left holding a dead cookie.

**Dialog is a client component.** `data-card.tsx` stays a server component that passes the owned tabs to a new `"use client"` `delete-account-dialog` in `src/components/account/`, built on `ui/modal`. The typed-username comparison runs on the client for feedback, and the server compares again after lowercasing; the server's answer is the one that counts. Copy stays in `src/content/en/account.ts`.

**Payments need no rule change.** A payment whose recorder is null is editable only by its payer, which `canModifyPayment` already implements. The change adds tests for that case. The payment history already omits an unknown recorder, so it needs no copy change.

## Risks / Trade-offs

- **[Frozen payments]** Payments recorded by a deleted recipient or owner can't be edited by the recipient role again. → Accepted in the proposal. Only the payer keeps rights, and amounts never change.
- **[Name drift]** A linked participant keeps the display name from deletion time as a guest. → The privacy page says so.
- **[Race on the owner check]** → Covered by the `RESTRICT` foreign key and the `23503` mapping.
- **[Email reuse]** A new account with the same email never inherits the old tabs, because participants lose `email` and `userId`. → Covered by a scenario in the spec.

## Migration Plan

Schema change: `events.owner_id` foreign key goes from `SET NULL` to `RESTRICT`. Generate with `pnpm db:generate` and commit the SQL with the schema edit, per AGENTS.md. No data change; existing null owners remain valid. Rollback is a new migration restoring `SET NULL`, since an applied migration is never edited. Deploy is a normal release.

## Open Questions

None.
