# Proposal

## Why

The add-people box invites typing a name, but account search matches only part of a username or a whole email address, so people can't be found by display name. People who split together repeatedly also have to be searched for again on every tab.

## What Changes

- Search also matches display names: typo-tolerantly for people you share a tab with, and only from the start of a word for everyone else.
- Focusing the empty box suggests accounts you share a tab with.
- Matches from your own tabs are listed before strangers, and an exact username or email comes first.
- Fixes: `@sam` finds `sam`; `_` and `%` are plain characters; results have a fixed order; your own account no longer takes one of the eight result slots.
- The privacy page says people can be found by display name and are suggested to those they share tabs with.

## Non-goals

- Suggesting guests or invited people who have no account.
- Database fuzzy matching (`pg_trgm`, `unaccent`), schema changes, or new dependencies.
- An opt-out from being searchable or suggested.
- Rate limiting account search.
- Arrow-key navigation of the suggestion list.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `participants`: account search matches display names and ranks results; the add-people box suggests people you share tabs with.
- `privacy-policy`: the page discloses display-name search and suggestions.

## Impact

- `src/lib/participants.ts`, a new `src/lib/people-match.ts`, `src/app/api/accounts/search/route.ts`.
- `src/components/people/search-chooser.tsx` and `use-account-search.ts`.
- `src/content/en/people.ts` and `privacy.ts`, `AGENTS.md`.
- Signed-in users can now find strangers by display name.
