# Tasks

## 1. Schema and invitation rules

- [x] 1.1 Add `participants.invitedUserId` its unique index, and indexes on `invitedUserId` and `email` in `src/db/schema.ts`; run `pnpm db:generate`. Verify: the generated SQL in `drizzle/` only adds the column, key, and indexes, and `pnpm db:migrate` applies it.
- [x] 1.2 In `src/lib/participants.ts`, make account adds invitations, add the creator's linked path, extend duplicate checks and `participantState`, and clear `invitedUserId` on link; add the pure viewer-invitation rule. Filter the creator's own id in `createEventRecord` (`src/lib/queries.ts`) and use the linked path in `createEventAction` (`src/lib/actions.ts`). Update the invited count in `queries.ts`, add `invitedUserId` to `BalancePerson` (`balance-list.tsx`), and pick `added_to_tab` recipients by `invitedUserId` at both call sites in `actions.ts`. Verify: integration tests cover invite, the invitee's notification, duplicates (linked, invited, account versus its email in both orders), creator, and self in submitted entries.

## 2. Accept and decline, and no more automatic linking

- [x] 2.1 Add `acceptInviteAction` and `declineInviteAction` in `src/lib/actions.ts` with their error codes; accept is one conditional update, maps `participants_user_unique` to `already_participate`, and (like claim approval) turns the account's other invitations on the tab into guests; refuse claims on invited participants when requested and when approved. Verify: integration tests cover accept, decline, another user's invitation, already-on-tab, two accepts at once, an old pending claim, a claim approved with an invitation outstanding, no handles for a pending invitee (the page's `payable` list), and unchanged exact cents including a 1001-cent split.
- [x] 2.2 Remove `linkInvitesByEmail`, `claimInvite`, and the `linkError` notice from `invite-claim.ts`, `auth.ts`, `auth-actions.ts`, `verify/route.ts`, the event page, `event-errors.ts`, and `content/en/event.ts`. Update the tests that rely on immediate linking, including `invite-linking.integration.test.ts`, `claim-conflict-log.test.ts`, and `src/app/__tests__/event-pages.test.ts`. Verify: tests show sign-in, signup, the invite link, and opening the tab leave the participant invited.

## 3. Pages and copy

- [x] 3.1 Add `event/invite-card.tsx`, hide claims and the "not in this tab" line for an invitee, and pass invited ids to the add-people control (`balance-list.tsx`, event page, `your-move.tsx`), with copy in `content/en/event.ts`. Verify: in the running app, accept and decline work, and the page source holds no handle of a pending invitee.
- [x] 3.2 Add `tabs/invitation-list.tsx`, its query, and copy in `content/en/tabs.ts`. Verify: an invitee with notifications off finds the tab on `/tabs`, with no amounts.
- [x] 3.3 Update copy in `content/en/notifications.ts`, `email.ts`, `account.ts`, `auth.ts`, and `privacy.ts` (with its "last updated" date); the invitation email says accept (not just join) and who can see handles; fix `privacy.ts`'s "when they sign in with that address" and "adds you to a tab" lines; say "a tab you've joined" in the signup hint (`auth.ts`) and saved notice (`account.ts`). Verify: `pnpm test` passes and `/privacy` and a dev-logged email read correctly.
- [x] 3.4 Update `AGENTS.md` (invitation rule in the access tiers, `invite-claim.ts`, schema, new components). Verify: no remaining text says sign-in or a link connects a participant.

## 4. Integration

- [x] 4.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build` with `POSTGRES_URL` set. Verify: all pass and integration tests are not skipped.
