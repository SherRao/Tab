# Proposal

## Why

A tab has a name, an optional date, and a currency, but nowhere to say what it is for. Someone opening a tab from a link, or coming back to it from "My tabs" weeks later, has to guess from the name. Trips, dinners, and shared costs often need a line of context: where, why, or which costs are included. Requested in [#344](https://github.com/SherRao/Tab/issues/344).

## What Changes

- A tab gains an optional description: plain text, at most 500 characters, line breaks kept.
- The owner sets it on the settings page, saved with the name, date, and currency.
- `/create` has an optional empty field, so it can be set at creation.
- The tab page shows the description under the title, and shows nothing when it is empty.
- `events` gains one nullable `description` column.
- The privacy page lists the description among what Tab keeps.

## Non-goals

- Markdown, links, or any rich text.
- A preview on `/tabs`. The issue asks for a prototype first, as a follow-up.
- Including the description in link previews. Those show the name and dates only.
- Any change to balances, settle-up, or payments.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `events`: adds the description and how the tab page shows it.
- `event-settings`: the owner can edit the description.
- `event-creation`: the creation form takes an optional description.

## Impact

- `src/db/schema.ts` and one migration adding `events.description`.
- `src/lib/event-description.ts` for the length and normalization rule, shared by the create and settings actions.
- The create and settings forms, the settings page, and the event header.
- `src/content/en/` copy for the new fields and errors, and the privacy page.
