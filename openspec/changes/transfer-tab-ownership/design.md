# Design

## Context

Ownership lives in one column, `events.ownerId` (nullable, references `users.id`). Every owner-only check compares it to the viewer: `updateEventSettingsAction` and the settings page in `src/app/(app)/e/[token]/settings/page.tsx` redirect non-owners with `only_owner_can_change_settings`, and `deleteEventAction` and claim approval do the same. Participants link to accounts through `participants.userId`, and `canEditEvent` in `src/lib/event-access.ts` treats the owner and linked participants as writers. The settings form (`src/components/event/event-settings-form.tsx`) renders the Owner `SettingRow` as a disabled `<select>` with `PLANNED` styling and `common.comingLater`. See proposal.md for the motivation and the decisions already taken (immediate transfer, previous owner stays a participant, no email).

No schema change is needed: `events.ownerId` already holds the owner, and the candidate's account is `participants.userId`.

## Goals / Non-Goals

**Goals:**
- One owner-only server action that moves `events.ownerId` to the account linked to a chosen participant.
- Eligibility enforced on the server, not only in the UI.
- Reuse the existing owner check, error code, and settings page.

**Non-Goals:**
- Acceptance, pending transfers, co-owners, notifications (see proposal.md).
- Any change to `canEditEvent`, `payments-access.ts`, or the claim flow.

## Decisions

**A separate action, `transferOwnershipAction`, not a field on `updateEventSettingsAction`.** The settings save already ignores owner values (the "Forged values are ignored" scenario), and folding ownership into it would make a forged owner field a write path. A separate action keeps the owner-only check and the eligibility check in one place. Alternative considered: a sixth field on the settings save. Rejected for that reason.

**Eligibility is checked server-side against the participant row.** The action takes a participant id from the form, loads it scoped to the event, and requires `participants.userId` not null and not equal to the current owner. The client never sends a user id, which matches the account-write rule in AGENTS.md. Alternative: accept a user id. Rejected: it would let the owner name an account that is not on the tab.

**Owner-only, same error path.** Non-owners get `redirect(eventErrorPath(token, "settings", "only_owner_can_change_settings"))`, as the existing actions do. Ineligible candidates get a new stable code (for example `owner_transfer_needs_account`) in `src/lib/event-errors.ts`, mapped to copy in `content/en/event.ts`.

**Previous owner's rights come from participation, not ownership.** Nothing is removed from them: `canEditEvent` still passes for their linked participant. Only the owner-only checks change, and they read `ownerId` on every request, so the loss takes effect on the next request with no cache to clear.

**Enable the control, keep the rest disabled.** The Owner `SettingRow` becomes a form with a select of eligible participants and a confirm button, submitted to the new action. It is no longer `PLANNED`; the "mark as settled" and regenerate rows stay disabled.

## Risks / Trade-offs

- **[Accidental handover]** The transfer is immediate and the previous owner can't take it back. → Mitigation: the confirm step names the new owner in the copy, and the previous owner can ask the new owner to hand it back (a second transfer, which the same action supports).
- **[Stale page]** Two tabs open, one showing the owner control. → Mitigation: the action rechecks `ownerId` on the server and returns the owner-only error if it changed.
- **[Owner with no linked participant]** The owner may have no participant row (see the `events` spec scenario "Owner who isn't a participant"). → The eligibility list simply excludes nothing extra; the transfer still works, and the previous owner then has no participant to write as. This is allowed by the proposal, and the spec's access tiers already cover a non-participant owner.

## Migration Plan

None. No schema or data change. Deploy is the normal release; rollback is reverting the action and the form, and `ownerId` values set by a transfer stay valid because they are ordinary account ids.

## Open Questions

None.
