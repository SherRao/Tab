# Tasks

## 1. Matching rules

- [x] 1.1 Add `src/lib/people-match.ts` (normalize, fold, score, ordering as in design.md) with `src/lib/__tests__/people-match.test.ts` covering "@sam", "@", "@s", "__", whole and partial emails, each score tier, "jonh"/"John", "jose"/"José", the error budgets at 3, 4, 7, and 8 characters, multi-word queries, and ordering ties (design.md table and merge order). Verify: `pnpm test people-match` passes.

## 2. Search and suggestions

- [x] 2.1 In `src/lib/participants.ts`, change `searchAccounts` to `searchAccounts(viewerId, query)` and add the suggestion read; escape `LIKE` characters and exclude the viewer in SQL. Update callers in `accounts-flow.integration.test.ts` and `account.integration.test.ts` (the username test must search as a different user). Add integration cases to `accounts-flow.integration.test.ts`, using a fresh viewer and targets with names unique to the file (earlier cases already link `ownertest` and `friendtest` to a shared tab), for: whole email of a shared-tab person, partial email, strict stranger matching, "__", shared-tab fuzzy matching, a pending claim, exact username beyond eight matches, suggestion order, and no email in any result. Verify (use this worktree's database port if 5432 is taken): `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test accounts-flow account.integration` passes, not skipped.
- [x] 2.2 Update `src/app/api/accounts/search/route.ts`: empty `q` returns suggestions, one character returns nothing, signed out stays 401. Add route cases to `accounts-flow.integration.test.ts` with a seeded shared tab: empty `q` (non-empty suggestions), "@", one character, a search, and signed out. Verify: those cases pass against a database, not skipped.

## 3. Chooser

- [x] 3.1 Add the suggestions heading to `src/content/en/people.ts`, and update `use-account-search.ts` and `search-chooser.tsx` as in design.md "Chooser behavior". Verify: in Chrome on `/create` and an event page: suggestions appear on focus, a pick works and keeps focus without reopening, added people are hidden, Escape and Tab-away close the list, clicking the heading or a disabled row doesn't, rows don't jump while typing, and a user with no shared tabs sees no list.
- [ ] 3.2 (Human) Check the same on Safari and a touch device; `search-chooser.tsx` is the file under test. Verify: a person confirms picks work on both; leave unchecked and flag it otherwise.

## 4. Disclosure and docs

- [x] 4.1 Update the "Who can see it" search item and `updated` date in `src/content/en/privacy.ts`. Verify: `/privacy` covers the `privacy-policy` delta and `pnpm test content` passes.
- [x] 4.2 In `AGENTS.md`, add `people-match.ts` and note suggestions under `participants.ts` and `api/accounts/search`. Verify: the named files and behavior match the code.

## 5. Multiselect

- [x] 5.1 Make `search-chooser.tsx` a controlled multiselect, used by `create-event-people-input.tsx` and `add-someone-control.tsx`, with copy in `src/content/en/people.ts`. Verify: in Chrome, the list stays open across picks, a second tap unselects, "Done" keeps the picks on `/create`, the event page adds only on "Add N people", and Escape there discards.
- [x] 5.2 Replace `addParticipantAction` with a transactional `addParticipantsAction` in `src/lib/actions.ts` and update its callers and tests. Verify: `pnpm test accounts-flow notifications event-access` passes against a database, not skipped.

## 6. Integration check

- [x] 6.1 Verify: `pnpm lint:ox && pnpm lint:format && POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test && pnpm build` all pass.
