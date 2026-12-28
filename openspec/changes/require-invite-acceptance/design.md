# Design

## Context

`participants.userId` is what grants edit access (`event-access.ts`), payment access
(`payments-access.ts`), handle visibility (event page), `/tabs` rows, and looser search
(`accountsSharingTabs`). Three paths set it without the account's agreement: `addParticipant` with
`mode: "account"`, `linkInvitesByEmail`, and `claimInvite`. See proposal.md.

## Goals / Non-Goals

**Goals:** one rule, one acceptance path; code that reads `userId` needs no new check.

**Non-Goals:** see proposal.md.

## Decisions

- **New column `participants.invitedUserId`** (nullable FK to `users`, set null on delete), unique per
  `(eventId, invitedUserId)` when set. `userId` stays null until acceptance. Rejected: setting `userId`
  with an `acceptedAt` flag, because every current and future reader would have to check it.
- **`addParticipant` with `mode: "account"` writes `invitedUserId` and `invitedAt`.** Creators are
  linked by a separate path; `createEventRecord` drops the creator's own id from submitted entries.
  Both duplicate checks cover one person under both forms: an account add is refused when the tab has
  that `userId`, `invitedUserId`, or an invitation to the account's email; an email invite is refused
  when the address belongs to an account already invited there. A linked account's email is not
  checked, so the refusal can't tell a tab member whose address it is.
- **Both notification call sites** (`createEventAction`, `addParticipantsAction`) pick recipients by
  `invitedUserId`; they pick by `userId` today, which would now notify nobody.
- **Email invitations are matched live** (`participants.email = users.email` and `invitedAt` set)
  instead of being written to `invitedUserId` at sign-in. Nothing runs at sign-in, so
  `linkInvitesByEmail`, its two callers, `claimInvite`, and the `linkError` notice are removed.
  `invitedEventPath` stays for the redirect.
- **Acceptance is a POST from the tab, including for emailed links.** Rejected: treating the link click
  or signup as acceptance, because mail scanners follow links and two rules are harder to check.
- **`acceptInviteAction` / `declineInviteAction`** need a session and the token, not `canEditEvent`.
  Accept is one conditional `UPDATE … WHERE userId IS NULL AND <on this event, invited, matches the
  session user by invitedUserId or email>`, not a read followed by a write. A violation of
  `participants_user_unique` (two invitations accepted at once) maps to `already_participate`.
  Accept and claim approval lock the account's row first, so simultaneous joins can't deadlock.
- **Linking retires the account's other invitations on the tab.** Accept and claim approval both turn
  them into guests, matched by `invitedUserId` or email, and clear `invitedUserId` on the linked row.
- **Claims on invited participants are refused when requested and when approved**, so one left pending
  from before can't be approved.
- **One pure rule** for "is this viewer's invitation", shared by the event page, `/tabs`, and actions.
- **Readers that change:** `participantState` and the admin counts treat `invitedUserId` as invited;
  the add-people control counts it as already on the tab. `invitedUserId` reaches the browser
  only within that list, which already carries account ids.
- **UI:** `event/invite-card.tsx` above the viewer's summary; `tabs/invitation-list.tsx` on `/tabs`.
- **Notification type `added_to_tab` and category `added` are kept**; only copy changes.

## Risks / Trade-offs

- [Accounts added before this stay linked] → accepted by the product owner; no backfill.
- [A joined person can still be made to look owed] → they chose the tab; the invitation says who sees handles.
- [Repeat invitations after a decline] → accepted; the person can turn the notification off.
- [Email invitees now need one more click, and unanswered ones show no handles] → the tab and `/tabs`
  show the invitation.
- [A mistaken decline, then a new invitation, leaves the money on the old guest] → accepted; the owner
  can approve a claim on the old guest before re-inviting.
- [A pending invitee can't record a payment they made] → the owner or recipient can, as for guests today.

## Migration Plan

Additive column and indexes from `pnpm db:generate`: the unique index above, plus indexes on
`invitedUserId` and `email` for the `/tabs` lookup. Linked rows are untouched. Existing unaccepted
email invitations stay invited and now need acceptance.

Fix forward rather than roll back. Old code restores automatic linking by email, so pending email
invitees would be linked on their next sign-in or tab view, reopening the hole for them, and pending
account invitees would look like claimable guests.

Release as `feat`, not `feat!`: a breaking-change marker would release 1.0.0.
