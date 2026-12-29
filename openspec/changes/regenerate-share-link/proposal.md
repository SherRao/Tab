# Proposal

## Why

An owner can't replace a tab's share link: the "Regenerate" button in tab settings is disabled.
Once a link reaches someone who shouldn't have it, the only way to shut them out is to delete the
tab. (GitHub issue #207.)

## What Changes

- The disabled "Regenerate" button on `/e/[token]/settings` starts working, for the owner only.
  After a confirmation, the tab gets a new link and the old one stops working for everyone,
  bookmarks and already-sent messages included.
- The owner lands on the settings page at the new link and is told the link was replaced.
- While the settings form has unsaved edits, the confirmation holds back replacing, so those edits
  aren't lost when the page moves to the new link.
- It works on draft and settled tabs, and restarts the auto-settle clock.
- People on the tab still reach it from `/tabs`. Notifications, admin reports, and invitations use
  the new link from then on.
- Invitation emails sent before the change still carry the old link, so following one shows the
  not-found page. The invitation stays listed on `/tabs` for the invited account.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `events`: the owner can replace a tab's share link.
- `event-settings`: the regenerate control becomes a working, confirmed action; the "planned
  settings" requirement goes, as nothing on the page is planned any more.

## Non-goals

- Keeping the old link as an alias, or any history of past links.
- Turning a link off without replacing it.
- Changing the token format, who can view a tab, or any money or payment rule.
- Changing how long invitation links last, or re-sending invitations.

## Impact

- `src/lib/actions.ts` (new owner-only action), `src/lib/queries.ts` (token generator shared with
  create).
- `src/components/event/` (the Sharing card gets its own form), the settings page.
- `src/content/en/event.ts`, `AGENTS.md`, integration tests.
- No schema change, migration, new dependency, or change to what is stored about anyone.
