# Proposal

## Why

Adding someone to a tab links their account without their agreement, and being on a tab is what
decides who sees their payment handles. Joining a tab should be the account owner's choice.

## What Changes

- Adding an existing account to a tab invites it. It is not linked until its owner accepts.
- An email invitation no longer links on sign-in, on opening the tab, or through the
  emailed link. The person accepts on the tab.
- The tab page shows a pending invitee an invitation to accept or decline. Declining leaves a guest.
- `/tabs` lists the viewer's pending invitations.
- A pending invitee stays usable as payer and assignee, but has no write access, no `/tabs` row, and
  their payment handles are never shown.
- Accounts already linked to a tab count as accepted.
- Notification, email, account-page, and privacy copy says "invited", and who can see handles.

## Non-goals

- Hiding handles from people already linked before this ships. A stranger who was added earlier stays
  linked (accepted by the product owner).
- Blocking people, rate-limiting invitations, or remembering a decline.
- Leaving a tab after accepting, or withdrawing an invitation.
- Restricting what a joined person can add to a tab, including an expense that makes them owe someone.
- Changing ids, account search, or how guest claims are decided.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `participants`: accounts are invited, then accept or decline; pending invitations on `/tabs`.
- `authentication`: signing in and invitation links no longer link a participant.
- `events`: the failed-invite-link report goes away; failures show when accepting. The transfer
  scenario says "not accepted" instead of "not signed in".
- `notifications`: being added becomes being invited.
- `payment-handles`: only people who have joined have handles shown.
- `participant-claims`: a pending invitee is not offered claims, and invited people can't be claimed or
  approved.
- `viewer-summary`: a pending invitee sees the invitation instead of "not in this tab".
- `privacy-policy`: the page says handles need the owner to have joined the tab.

## Impact

- Schema: `participants.invitedUserId` and a migration.
- `src/lib/participants.ts`, `invite-claim.ts`, `actions.ts`, `auth.ts`, `auth-actions.ts`,
  `queries.ts`; `src/app/auth/verify/route.ts`; the event and `/tabs` pages.
- Copy in `src/content/en/`, `AGENTS.md`, and integration tests that rely on immediate linking.
