# Design

## Context

- `events.shareToken` is unique and is the only key to `/e/[token]`. Everything that builds a tab
  link from the database (`/tabs`, invitations list, notifications, admin reports,
  `invitedEventPath`) reads it live. Links already sent out are the only stored copies.
- `sendInvitation` (`src/lib/actions.ts`) emails
  `/auth/verify?token=…&next=/e/<token>`, and the verify route prefers `next` over
  `invitedEventPath`. Its sign-in token lasts 15 minutes (`LOGIN_TOKEN_TTL_MS`).
- The Sharing card in `event-settings-form.tsx` is inside the settings save `<form>`.

## Goals / Non-Goals

**Goals:** one owner-only write on the event row; old invitations that can still sign someone in
keep landing on the tab.

**Non-Goals:** see proposal.md. No schema change or migration.

## Decisions

### `regenerateShareLinkAction(formData)`

Follows `setSettledAction` / `transferOwnershipAction`: `requireSession` (returning to settings),
`getEventByToken`, owner check against `events.ownerId` with
`only_owner_can_change_settings`. Not `canEditEvent` or `requireEditableEvent`: this is a
restricted write, and it moves no money, so a settled tab is allowed.

One update sets `shareToken` and `lastActivityAt`, guarded on the event id, `ownerId`, and the old
token, so a concurrent transfer or a second regenerate changes nothing (then `redirect("/tabs")`,
as the old link may be dead). It revalidates `/e/<old>`, `/e/<old>/settings`, `/e/<new>`,
`/e/<new>/settings`, and `/tabs`, then redirects to `/e/<new>/settings?regenerated=1`.

### Token generation

Export a `newShareToken()` (`nanoid(16)`) from `queries.ts` and use it in `createEventRecord` and
the action, so the two can't drift. No retry loop: a collision is not a realistic event, and the
unique constraint would refuse it.

### Its own form, in `share-link-form.tsx`

HTML forms can't nest, so the Sharing card moves out of `EventSettingsForm`'s save form into a
client component, rendered by `EventSettingsForm` after that form and before `SettleTabForm`,
like the other controls that act on their own. The card therefore sits below Save.

Confirmation follows `settle-tab-form.tsx` (`ui/modal`, `SubmitButton`, autofocused Cancel)
rather than `delete-tab-button.tsx`'s `window.confirm`. The success message is a `ui/notice` on
the settings page, shown for `?regenerated=1`.

### Invitation links use the invited tab's current path

In the verify route, for a token with a `participantId`, `invitedEventPath` wins over `next`; the
same value is passed on as `next` to `/auth/signup`, or a new account would still be sent to the
old link. Tokens without a `participantId` are unchanged.

Alternative: stop putting `next` in invitation emails. That wouldn't fix emails already sent.

## Risks / Trade-offs

- [An unexpired invitation gives its holder the new link, even if the invitation was since
  declined or retired] → Accepted: it needs the invited mailbox and lasts at most 15 minutes.
- [After 15 minutes an invitation email has no working link: its sign-in link is expired, and the
  plain fallback link is the old one] → Accepted: the invitation stays on `/tabs`. A person with
  no account has to sign up with the invited address. Longer-lived invitations are out of scope.
- [Old notification emails lead to the not-found page] → Intended; in-app notifications and
  `/tabs` use the new link.
- [People on the tab with it open see the not-found page] → Intended; `/tabs` has the new link.
- [Regenerating between following an invitation and finishing signup sends the new account to
  the old link] → Accepted: a seconds-wide window, and `/tabs` lists the invitation.
- [Unarchived `mark-tab-settled` also modifies "Planned settings appear disabled", which this
  change removes] → Archive `mark-tab-settled` before this change.

## Migration Plan

Ordinary deploy. Rolling back disables the button again; replaced links stay replaced.
