# Tasks

## 1. State and lock

- [x] 1.1 Add `events.settled` in `src/db/schema.ts` and generate the migration in `drizzle/`. Verify: `pnpm db:migrate` applies it and existing rows read `false`.
- [x] 1.2 Add `setSettledAction` to `src/lib/actions.ts` and make `setDraftAction` skip settled tabs. Verify: integration tests for owner, non-owner, double submit, settling a draft, reopening, and `tab_ready` rows marked read pass.
- [x] 1.3 Add the `tab_settled` lock to every write in the design (`src/lib/actions.ts`, `action-errors.ts`, `event-errors.ts`, copy in `src/content/en/`), including currency. Verify: integration tests show each write refused on a settled tab and working after reopen, claim approval and a settings save that keeps the currency still working, and a 1000-cent three-way receipt still netting +666/-333/-333.

## 2. Settings control

- [x] 2.1 Replace the disabled checkbox in `components/event/event-settings-form.tsx` with a settle/reopen section and confirmation in `components/event/`, fed by `app/(app)/e/[token]/settings/page.tsx`; copy in `content/en/event.ts`. Verify: in the running app, the warning appears only with non-zero balances, cancel changes nothing, and saving settings leaves the state alone.

## 3. Settled on screen

- [x] 3.1 Pass `settled` through the event page to `your-move`, `payments-panel`, `event-header`, the receipt, balance, and group components, and `event-tabs`' settle count; copy in `content/en/event.ts`. Verify: `components/event/__tests__/event-markup.test.ts` shows no transfer, payment control, or "all settled" wording for a viewer with a balance; check owner, debtor, creditor, and signed-out viewers in the running app, including a phone width.
- [x] 3.2 Redirect `expenses/new` and `expenses/[id]/edit` to the event page on a settled tab. Verify: both URLs redirect.
- [x] 3.3 Replace `ui/draft-tag.tsx` with `ui/status-tag.tsx`, tag settled tabs in `event-header` and `tabs/tab-list.tsx`, and select `settled` in `getParticipatingEvents` (`src/lib/queries.ts`); copy in `content/en/common.ts`. Verify: both pages show "Settled", and drafts still show "Draft".

## 4. Auto-settle

- [x] 4.1 Add `events.last_activity_at` and `events.settle_warned_at` (`src/db/schema.ts`, `drizzle/` with the backfill). Verify: on a database with older rows, `pnpm db:migrate` sets each tab's value to its latest addition.
- [x] 4.2 Add `touchEvent` and call it from every write in `src/lib/actions.ts` and from `linkAccount` (`src/lib/participants.ts`) and `declineInvitation` (`src/lib/invite-claim.ts`). Verify: integration tests show each write and account link moves the clock, and a view that links nobody doesn't.
- [ ] 4.3 Add the pure auto-settle rules in `src/lib/`. Verify: unit tests cover 7, 27, and 30 days, the 3-day gap, activity after a warning, drafts, empty and ownerless tabs, and one cent outstanding.
- [ ] 4.4 Add the `tab_settling` type (`schema.ts`, `notification-prefs.ts`, `notificationPath`, copy in `content/en/notifications.ts`, `email.ts`, and the Payments hint in `account.ts`). Verify: unit tests for category, path, line, and email (escaped tab name, no amount) pass.
- [ ] 4.5 Add `src/app/api/tabs/auto-settle/route.ts`, the `crons` entry in `vercel.json`, and `CRON_SECRET` in `.env.example`. Verify: integration tests cover missing and wrong secret, preview, warn, settle, and a repeated run.
- [ ] 4.6 Describe auto-settle on the settings page and the warning email in `content/en/privacy.ts` (set its `updated` date). Verify: both show in the running app.
- [ ] 4.7 (Human) Add `CRON_SECRET` in Vercel Production and confirm the cron is listed after the release. Verify: the first run's counts appear in the logs.

## 5. Wrap up

- [ ] 5.1 Update `AGENTS.md` (the lock and `touchEvent` rules under access tiers, the cron route under machine calls, `setSettledAction`, `ui/status-tag`, the settings page's disabled controls). Verify: the sections name them.
- [ ] 5.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build` with `POSTGRES_URL` set. Verify: all pass with no skipped integration tests.
