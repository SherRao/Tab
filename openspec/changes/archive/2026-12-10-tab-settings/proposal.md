# Proposal

## Why

A tab's name and date can only be set once, on `/create`. A typo or a trip
that moved can't be fixed short of deleting the tab. The owner's other
controls are scattered: the simplified-payments toggle sits inside settle-up
and "Delete tab" sits in an "Actions" card at the bottom of the sidebar. A
single settings screen gives the owner one place to manage the tab, and room
for the settings planned next.

## What Changes

- New owner-only **Tab settings** page at `/e/[token]/settings`, reached from
  a **Settings** button next to "+ Add expense" in the event header. The
  button is shown only to the owner.
- The owner can edit the tab's **name** and **date** (none, one day, or a
  range), with the same rules as `/create`, and turn **simplified payments**
  on or off. All three save together.
- The simplified-payments control moves from settle-up to the settings page.
  Settle-up keeps showing whether it's on or off, to every viewer, without a
  control.
- **Delete tab** moves from the sidebar "Actions" card to a danger zone at
  the bottom of the settings page. The "Actions" card is removed.
- The settings page also shows four controls for settings that aren't built
  yet, laid out in their groups like the working controls but **disabled**:
  **currency**, **mark as settled**, **regenerate share link**, and
  **transfer ownership**. They have no backend and saving the form never
  changes them.
- The date picker in `create-tab-form` is extracted into a shared component
  so create and settings use the same control.

## Capabilities

### New Capabilities

- `event-settings`: the owner-only settings page for an event: who can open
  it, editing the name and date, where simplified payments and deletion are
  controlled, and the disabled controls for settings planned next.

### Modified Capabilities

- `balances`: the simplified-payments control moves out of settle-up into
  event settings; settle-up shows the mode to everyone with no control.
- `event-deletion`: the "Delete tab" button lives on the settings page
  instead of the event page.

## Non-goals

- Implementing currency, mark as settled, regenerating the share link, or
  transferring ownership. Each will be its own change; this one only places
  their disabled controls. Currency in particular is app-wide today
  (`CURRENCY_SYMBOL`) and needs per-event money formatting.
- Letting non-owners edit anything on the settings page. Name and date stay
  owner-only even though other writes (expenses, people) are open to any
  signed-in user with the link.
- Schema changes. Name, dates, and `simplifyDebts` already exist on `events`.
- Editing participants or groups from settings; they stay on the event page.

## Impact

- New route `src/app/(app)/e/[token]/settings/page.tsx` and components under
  `src/components/event/`.
- `src/lib/actions.ts`: a new owner-only action saving name, dates, and
  simplified payments; `setSimplifyDebtsAction` is replaced by it.
- `src/components/event/event-header.tsx`, `settle-mode-toggle.tsx`,
  `delete-tab-button.tsx`, the event page, and `create-tab-form.tsx` (date
  picker extraction).
- Copy in `src/content/en/event.ts` (settings section) and shared date copy.
- Integration tests for the new action; the simplified-payments setting test
  moves to it.
- No new dependencies, no migration, no change to who can read anything.
  Write access: name and date become editable, owner-only.
