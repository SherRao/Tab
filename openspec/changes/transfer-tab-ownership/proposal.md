# Proposal

## Why

A tab's owner can't hand it to anyone else. The "Owner" select on the settings page is disabled, so the only way for an owner to leave a tab is to delete it, along with everyone's receipts and balances. This also blocks account deletion (#199), because an account that owns tabs has no way out short of deleting them.

## What Changes

- The owner can choose another participant on the tab and transfer ownership to them. The transfer takes effect at once; the new owner does not have to accept it.
- Candidates are participants linked to a signed-in account, excluding the current owner. Guests and invited participants cannot own a tab, so they are never offered.
- After the transfer, the previous owner stays a normal linked participant. They keep their balance, receipts, and payment rights. They lose the owner-only actions: settings, deleting the tab, and approving or denying claims.
- The new owner gains those owner-only actions immediately.
- The "Owner" select on `/e/[token]/settings` becomes enabled for the owner and shows the current owner and the eligible participants. Its copy lives in `src/content/en/event.ts`.
- No email is sent to either person in this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `events`: the "Event ownership" requirement covers ownership passing to a new owner, and a new "Ownership transfer" requirement sets who may be chosen and what the transfer changes.
- `event-settings`: the "Planned settings appear disabled" requirement drops its owner control, and a new requirement adds the enabled owner control to the settings page.

## Non-goals

- Acceptance by the new owner, and any pending or revocable transfer state.
- Co-owners or more than one owner per tab.
- Email or in-app notification to either person (belongs to the `notifications` change).
- Transferring ownership of an account, or any change to account deletion (#199 covers that once this lands).
- Changing who may write payments, expenses, or groups. Those rules are unchanged, so the previous owner keeps them only as a linked participant.

## Impact

- Data: `events.ownerId` is updated. No schema change is expected; confirm during design.
- Server: a new owner-only server action in `src/lib/actions.ts` that checks `events.ownerId` and the candidate's linked `userId`. It must reject a candidate who is not linked to an account, and the owner passing their own id.
- UI: `src/components/event/event-settings-form.tsx` (the disabled select) and its copy in `src/content/en/event.ts`.
- Tests: integration tests for the action and access checks; unit tests if the eligibility rule lives in `src/lib/`.
- Closes #198 when merged.
