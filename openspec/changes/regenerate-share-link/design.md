# Design

## Context

- `events.shareToken` is unique and is the only key to `/e/[token]`. Everything that builds a tab
  link from the database (`/tabs`, invitations list, notifications, admin reports,
  `invitedEventPath`) reads it live. Links already sent out are the only stored copies.
- `sendInvitation` (`src/lib/actions.ts`) emails a sign-in link with `next=/e/<token>`, so an
  invitation keeps the old link. Its sign-in token lasts 15 minutes (`LOGIN_TOKEN_TTL_MS`), and
  the invitation itself is listed on `/tabs` by the live join.
- The Sharing card in `event-settings-form.tsx` is inside the settings save `<form>`.

## Goals / Non-Goals

**Goals:** one owner-only write on the event row.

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

Unsaved edits: `EventSettingsForm` sets an `edited` flag on its first change (`onChange`), and passes
it to `ShareLinkForm` as `unsaved`. While it's set, the confirmation shows `regenerateUnsaved` in a
warning `Notice` and renders no submit button. Nothing is tracked after a successful save, since
that navigates away from the page.

### Invitation emails are not rewritten

The invitation flow, `/auth/verify`, and signup don't change. An old invitation email's link lands
on the not-found page, inside or after its 15 minutes; the invitation remains on `/tabs` once the
invited account signs in.

## Risks / Trade-offs

- [Invitation emails sent before a regenerate lead to the not-found page] → Accepted, by owner
  decision: the old link is meant to stop working. The owner can send the new link.
- [Old notification emails lead to the not-found page] → Intended; in-app notifications and
  `/tabs` use the new link.
- [People on the tab with it open see the not-found page] → Intended; `/tabs` has the new link.
- [Unarchived `mark-tab-settled` also modifies "Planned settings appear disabled", which this
  change removes] → Archive `mark-tab-settled` before this change.

## Migration Plan

Ordinary deploy. Rolling back disables the button again; replaced links stay replaced.
