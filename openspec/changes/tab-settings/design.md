# Design

## Context

See proposal.md for the motivation. Relevant current state:

- `events` already has `name`, `startsOn`/`endsOn` (`date`, string mode,
  with a check constraint that the end is after the start), `simplifyDebts`,
  and `ownerId`. No schema change is needed.
- `createEventAction` validates the name (trimmed, non-empty,
  `MAX_NAME_LEN` = 100) and dates through `parseEventDates`
  (`src/lib/event-dates.ts`).
- The date picker (one day / range chips, two `type="date"` inputs, inline
  validation) is built into `src/components/create-tab-form.tsx`, with its
  pure helpers `DateDraft`, `submittedDates`, and `dateDraftError` exported
  from the same file and covered by its colocated test. Its copy is
  `create.form.date` in `src/content/en/create.ts`.
- `setSimplifyDebtsAction` plus `src/components/event/settle-mode-toggle.tsx`
  provide the owner toggle inside settle-up (rendered through
  `PaymentsPanel`'s `modeControl` slot). Tested by
  `src/lib/__tests__/simplify-debts-setting.integration.test.ts`.
- `DeleteTabButton` (`src/components/event/delete-tab-button.tsx`) is a
  client component calling `deleteEventAction(token)`. It's rendered in an
  owner-only "Actions" `SectionCard` on the event page.
- The event page already reads `?settingsError=` and `src/lib/event-errors.ts`
  already maps `only_owner_can_change_settings`.
- Sub-pages such as `/e/[token]/expenses/new` use `AppFrame` with a back link
  and a `display` heading. The settings page follows that layout.

## Goals / Non-Goals

**Goals:**

- One server action that saves name, dates, and simplified payments, checks
  ownership, and validates the same way creation does.
- One date picker shared by create and settings.
- Disabled planned controls that can't affect what's saved.

**Non-Goals:**

- Optimistic UI or client-side saving. A plain form post with a redirect is
  enough here.
- Any backend for the four planned settings.

## Decisions

### A route, not a modal

`/e/[token]/settings` (`src/app/(app)/e/[token]/settings/page.tsx`). It
matches the expense editor routes, gives the error redirects a URL to land
on, and needs no focus-trap or modal state. *Alternative:* a modal on the
event page. Rejected because it needs client state and a different error
path, and the page already carries a lot.

### Page access order

The page loads the event first and calls `notFound()` for an unknown token.
It then calls `requireSession(`/e/${token}/settings`)` so a signed-out
visitor signs in and comes back. A non-owner is redirected with
`eventErrorPath(token, "settings", "only_owner_can_change_settings")`. The
existing error text ("Only the event owner can change this setting") is
general enough to reuse.

### One action: `updateEventSettingsAction(formData)`

It lives in `src/lib/actions.ts` and reads only `token`, `name`, `startsOn`,
`endsOn`, and `simplifyDebts` (a checkbox: present means on).

1. `requireSession(`/e/${token}/settings`)`, load the event (unknown token →
   `/`), owner check → settings error on the event page.
2. Trim the name; empty or longer than `MAX_NAME_LEN` → redirect to
   `/e/${token}/settings?error=name`.
3. `parseEventDates(startsOn, endsOn)`; not ok →
   `/e/${token}/settings?error=dates`.
4. One `update events set name, starts_on, ends_on, simplify_debts`.
5. `revalidatePath` for `/e/${token}`, `/e/${token}/settings`, and `/tabs`,
   then redirect to `/e/${token}`.

`setSimplifyDebtsAction` is removed because nothing else calls it, and its
integration test moves to the new action. *Alternative:* keep a separate
action per field. Rejected because the form saves everything together and
one ownership check is simpler to audit.

Settings-page validation errors use their own small code set (`name`,
`dates`), resolved on the settings page from `event.settings.errors`. They
don't go through `event-errors.ts`, which maps the event page's error slots.
Unknown codes are ignored.

### Shared date picker

Extract the fieldset into `src/components/event/event-date-fields.tsx`
(`EventDateFields`, a client component taking `value: DateDraft`,
`onChange`, and `showError`). Move `DateDraft`, `submittedDates`, and
`dateDraftError` into that file and re-point `create-tab-form` and its test
at them. Move the date copy from `create.form.date` to `common.eventDate`,
since two screens now share it, as AGENTS.md requires.

The settings form is a client component,
`src/components/event/event-settings-form.tsx`, because the date picker
holds state. It submits a native `<form action={updateEventSettingsAction}>`
with hidden `startsOn`/`endsOn` inputs computed by `submittedDates`, the
same pattern `create-tab-form` uses. Its initial draft comes from the event:
`isRange = endsOn != null`. Unlike create, which reveals a date error on
Continue, settings shows it as soon as the dates are invalid and disables
Save: Save sits far below the date fields, so an error revealed only on
submit would go unseen. The server check is still the authority.

### Planned controls are inert by construction

The disabled controls are rendered with `disabled` and **no `name`
attribute**, so the browser never submits them, and the action never reads
those fields. A forged request carrying `currency`, `settled`, `token`
changes, or `ownerId` therefore has nothing to bind to. They show real
values where one exists:

- **Currency**: a select with one option built from `CURRENCY_SYMBOL` and
  copy, for example "US dollar ($)".
- **Mark as settled**: an unchecked checkbox.
- **Share link**: `/e/{token}` with a disabled "Regenerate" button.
- **Owner**: a select with one option, the owner's display name (the viewer,
  since only the owner gets here).

They sit in the same groups (Details, Settle-up, Sharing) as the working
controls, with no "coming soon" label, as the user decided.

### Moving delete and the simplify control

- `DeleteTabButton` moves unchanged into a danger-zone `SectionCard` on the
  settings page, outside the save `<form>` so the two never submit together.
  The event page's "Actions" card is removed, and its copy moves to
  `event.settings.danger`.
- `settle-mode-toggle.tsx` becomes `settle-mode-status.tsx`
  (`SettleModeStatus`), status text only, with no form and no `isOwner`. The
  `modeControl` slot on `PaymentsPanel` stays and now receives the status.
  The `turnOn`/`turnOff`/`saving` copy is removed.

### Header button

`EventHeader` gains an `isOwner` prop. When it's true, a `btn-ghost`
"Settings" link sits to the left of the `btn-ink` "+ Add expense" in the
existing `flex justify-end` row (gap added). Add expense stays the main
action.

### Access change

Name and dates become writable after creation, owner-only, matching the
restricted-write tier used for delete and claims. Nothing else changes about
who can read or write what. No schema change and no migration.

## Risks / Trade-offs

- [Disabled controls with no explanation may read as broken] → An accepted
  product decision; a `title` hint can be added later without a spec change
  to the working settings.
- [Owner unavailable means nobody can fix a typo] → Accepted; transfer
  ownership is one of the planned settings.
- [Moving `create.form.date` copy could break the create form] → The
  create-tab-form test covers the date helpers; check `/create` by hand.
- [Removing `setSimplifyDebtsAction` breaks any stale client bundle posting
  to it] → Server action IDs change on deploy anyway; a stale page just
  needs a reload.

## Migration Plan

None. No schema or data change. Rolling back is reverting the change.
