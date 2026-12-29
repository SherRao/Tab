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
- It works on draft and settled tabs, and restarts the auto-settle clock.
- People on the tab still reach it from `/tabs`. Notifications, admin reports, and invitations use
  the new link from then on.
- An emailed invitation link sent before the change, and still within its 15 minutes, lands on the
  tab at its current link.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `events`: the owner can replace a tab's share link.
- `event-settings`: the regenerate control becomes a working, confirmed action; the "planned
  settings" requirement goes, as nothing on the page is planned any more.
- `authentication`: an invitation link lands on the invited tab's current link.

## Non-goals

- Keeping the old link as an alias, or any history of past links.
- Turning a link off without replacing it.
- Changing the token format, who can view a tab, or any money or payment rule.
- Changing how long invitation links last, or re-sending invitations.

## Impact

- `src/lib/actions.ts` (new owner-only action), `src/lib/queries.ts` (token generator shared with
  create).
- `src/app/auth/verify/route.ts` (where an invitation link lands).
- `src/components/event/` (the Sharing card gets its own form), the settings page.
- `src/content/en/event.ts`, `AGENTS.md`, integration tests.
- No schema change, migration, new dependency, or change to what is stored about anyone.
