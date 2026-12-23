# Design

## Context

`searchAccounts` in `src/lib/participants.ts` runs one query (`username ilike %q%` or exact email, `limit 8`, no order). `GET /api/accounts/search` filters out the caller after that limit. `SearchChooser`, shared by the create form and the event page, opens its list at two typed characters and closes it only on an outside `mousedown`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:** matching and ranking rules that are pure and unit-testable; one endpoint and one chooser for both screens.

**Non-Goals:** see proposal.md.

## Decisions

### Two queries, merged in TypeScript

1. Everyone the caller shares a tab with: a self-join of `participants` on `event_id` where one side is the caller's `user_id` and the other a different non-null `user_id`, joined to `users`, grouped by account, with the count of shared tabs and the newest shared tab's `createdAt`.
2. Anyone who matches strictly: SQL on `users`, excluding only the caller, with an exact username or email ordered first (so the limit can't drop it) and then by username, `limit 8`. It may return shared-tab accounts; this is the only query that sees email, so its email hit takes the exact place in the merge.

`searchAccounts(viewerId, query)` deduplicates by id, orders as the spec says, and cuts to eight. A second function returns the suggestion list from query 1 alone.

Alternative: `pg_trgm` over all accounts. Rejected: it scores short transposed names poorly ("jonh" and "john" share few trigrams), needs an extension and migration, and loose matching over strangers mostly surfaces the wrong person.

### Matching lives in `src/lib/people-match.ts`

Pure functions, no database:

- **Normalize:** compose (NFC, so a typed accent isn't a second character), trim, collapse spaces, lowercase. A leading "@" is removed and marks a username-only search. Then fewer than two characters, or more than 254, finds nothing.
- **Email:** text that still contains "@" is compared with whole email addresses only (and only if it passes `isValidEmail` from `src/lib/account-rules.ts`). No name or username matching, so a partial email finds nothing.
- **Fold** (shared-tab accounts only): NFD, strip U+0300 to U+036F, then NFC, on both sides.
- **Score** a shared-tab account with the best tier over its username and display name (username only after "@"). An account takes its best tier; neither field outranks the other.

| Tier | Rule |
| --- | --- |
| 1 exact | the query equals the whole username or display name |
| 2 prefix | the username, the display name, or a word in either starts with the query |
| 3 substring | the username or display name contains the query |
| 4 fuzzy | every query word is within its error budget of the start of some candidate word |

For tiers 2 and 4, words are split on space, hyphen, underscore, and dot. (Strict matching of strangers splits only display names, on space and hyphen.) Distance is optimal string alignment (an adjacent swap costs one). The budget comes from the query word's length. A query with no words (`__`, `..`, `--`) never matches fuzzily.

Email is never scored or folded. No fuzzy-search library.

**Merge order:** exact username or email; then shared-tab accounts by tier, shared tab count, newest shared tab, username; then everyone else by username.

### Strict SQL matching

Escape `\`, `%`, and `_` before building patterns. Display name matches `q%`, `% q%`, or `%-q%`. Accent folding isn't applied here (it needs the `unaccent` extension).

### The same endpoint serves suggestions

A `q` that is empty after trimming returns the suggestion list (up to 50 accounts). Anything else searches, under the length rule above, so "@" and "@s" return nothing. The client removes already-added ids and shows twenty. Sending 50 keeps twenty available on a tab that already holds many of them.

Alternative: pass suggestions as page props. Rejected: two pages would fetch and thread them for a list most visits never open.

### Chooser behavior

- `useAccountSearch` keeps suggestions apart from search results, fetches them on first focus, and fails silently.
- While a newer query is waiting (from the keystroke, including the debounce), the previous search results stay and "Searching…" shows, so rows don't vanish and shift the guest row under the pointer. "Searching…" is the last row, pinned to the bottom, so it doesn't push the others down. Suggestions are never shown under typed text, and typed-text results are cleared when the text drops below two characters. An error belongs to the query that raised it.
- The list opens on focus and on click (focus may not fire again after Escape or the button).
- It closes on Escape and when focus leaves the whole box; this replaces the document `mousedown` listener. The `<ul>` itself calls `preventDefault` on `mousedown`, covering rows, the heading, disabled buttons, and the scrollbar, because Safari doesn't focus a clicked button and the blur would close the list before the click lands.
- After Escape or the confirm button, focus returns to the input and the list stays closed.
- Safari by default doesn't Tab to buttons, so Tab closes the list there. Accepted.
- A heading row labels the suggestions.

### Multiselect

`SearchChooser` is controlled: the caller holds the selected entries. With nothing typed it lists the suggestions, then selected entries that aren't among them (guests, invites, search picks), so every selection can be unselected and no suggested row moves. A button pinned to the top of the list, beside the heading, is "Done" on `/create` and "Add N people" on the event page, where closing any other way clears the selection. Nothing is saved there before the button because Tab can't remove one participant. `addParticipantsAction` (was `addParticipantAction`) adds the batch in one transaction, then sends invitations and notifications, so a refused entry adds nobody, as on `/create`. Switching windows blurs the input without closing the list.

Alternative: chips under the box. Rejected by the user in favor of the dropdown.

### Who can read what (a change)

- Signed-in users can now find a stranger by the start of a word in their display name.
- They now get the usernames of people who share a tab with them without searching. Tabs already show those people's names and pictures.

Both are on `/privacy` and in the `participants` spec. No schema change and no write access change.

## Risks / Trade-offs

- [Listing accounts by two-letter prefixes] → needs a session, eight results per query, word starts only. No rate limit exists today; unchanged.
- [Anyone who can add your account to their tab appears in your suggestions, and can rank first by adding you to several] → accepted with no mitigation; no block feature is in scope.
- [`addParticipant` accepts any account id, so someone could add strangers and read their usernames from suggestions] → display name and picture are already exposed that way; accepted.
- [A stranger "José" isn't found by "jose"] → accepted limit of not using `unaccent`.
- [The shared-tab query has no index on `participants.user_id`, and matching is in memory] → fine at today's size; add an index if it shows up.
