# Tasks

This change stacks on the notifications change (`src/lib/notifications.ts`,
`notification_preferences`, the bell). Apply it only once that has merged to
`main`.

Integration tests need a local database. With `pnpm dev` running, run them
with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test <file>`.
Seed users with emails and usernames unique to the file, use the seeded rows'
real ids, and scope assertions to your own rows (other files' users exist in
the same database, so count only your own when checking a fan-out). Mock
`sendEmail` and `sendEmailBatch` instead of reading the console.

Before writing code, read the Next.js Route Handlers guide in
`node_modules/next/dist/docs/` (AGENTS.md).

## 1. Schema and migration

- [ ] 1.1 In `src/db/schema.ts`:
  - add the `releases` table (`id`, unique `version`, `announced_at`, `email_cursor` default 0, `emails_done_at`);
  - add `release` to `NOTIFICATION_TYPES` and `releases` to `NOTIFICATION_CATEGORIES`;
  - on `notifications`: make `eventId` nullable, add `releaseId` → `releases` (cascade), replace `notifications_reference_check` as in design.md, and add the partial unique index `notifications_user_release_unique` on `(user_id, release_id) WHERE release_id IS NOT NULL`;
  - relations.

  Run `pnpm db:generate` and commit the generated migration with the schema change.

  Verify: `pnpm db:migrate` applies cleanly on a fresh database and on one with existing notifications; `pnpm build` type-checks.

## 2. Preferences

- [ ] 2.1 In `src/lib/notification-prefs.ts`: map `release` → `releases` in `categoryOf`, and make `DEFAULT_PREFERENCES` per category with `releases: { inApp: true, email: false }`. Extend `src/lib/__tests__/notification-prefs.test.ts`: `release` maps to `releases`; no rows gives releases in-app on and email off and every other category both on. Verify: the test passes.
- [ ] 2.2 Add the fifth row's copy to `account.notifications.categories` in `src/content/en/account.ts` ("Tab updates", "New features and improvements in Tab.") and reword `account.notifications.intro` if it only mentions tabs. The card already iterates `NOTIFICATION_CATEGORIES`; check that it does and that `updateNotificationPreferences` saves the new category. Extend `src/lib/__tests__/account.integration.test.ts`: saving stores five categories. Verify: `pnpm test src/content` and the integration test pass.

## 3. Release notes content

- [ ] 3.1 Create `src/content/en/releases.ts` with the `ReleaseNote` type (`headline`, `items`) and `releaseNotes: Record<string, ReleaseNote | null>`, starting with an entry for the release that ships this change. Add `src/content/__tests__/release-notes.test.ts`: keys are semver; headline ≤ 60 characters; 1 to 5 items of ≤ 160 characters; no `#<digits>`, no `^\w+(\(.+\))?!?:` prefix, no `http`, no backticks, no `*`/`_`/`[` Markdown, no `\d+\.\d+\.\d+`. Verify: the test passes, and fails on a sample entry with "(#354)".
- [ ] 3.2 Add `notifications.lines.release` ("What's new in Tab: {headline}") and `notifications.releaseFallback` ("Tab has been updated") to `src/content/en/notifications.ts`, and a `release` case in `notificationLine` that looks the headline up in `releaseNotes`. Add `whatsNew` copy (page heading, intro, empty state) to a new `src/content/en/whats-new.ts` and `meta.whatsNew` to `src/content/en/meta.ts`. Verify: `pnpm test src/content` passes.

## 4. Email

- [ ] 4.1 Add an optional `list?: string[]` to `renderEmailHtml`'s layout in `src/lib/email-html.ts`, rendered as an escaped `<ul>` after the body. Extend its test: list items with `<b>` and `&` are escaped; no list renders as before.
- [ ] 4.2 Add `sendEmailBatch(messages, { idempotencyKey })` to `src/lib/email.ts` over `resend.batch.send` (at most 100), printing each message to the console like `sendEmail` when `RESEND_API_KEY` is unset, and returning false and logging only the count and key on failure.
- [ ] 4.3 Add `releaseEmail(note, { whatsNewUrl, settingsUrl })` to `src/content/en/email.ts` as in design.md. Add `src/content/__tests__/release-email.test.ts`: subject has the headline; text lists every item and both URLs; HTML escapes the copy; no version number appears. Verify: `pnpm test src/content` passes, including the client-imports test.

## 5. Announcing

- [ ] 5.1 Create `src/lib/release-announcements.ts` with `announceRelease(version, { email })` as in design.md: the transactional `releases` insert plus in-app `INSERT … SELECT` using the preference defaults from `notification-prefs.ts`; then email rounds under `FOR UPDATE NOWAIT`, 5 batches of 100 per call, cursor advanced per batch, idempotency key `release-<version>-<cursor>`, returning `done`, `in_progress`, or `busy` with counts. No copy, no logging of addresses.
- [ ] 5.2 Add `src/lib/__tests__/release-announcements.integration.test.ts` (mock `sendEmailBatch`):
  - your seeded users with defaults get one in-app row each and no email; a user with in-app off gets no row; a user with email on gets one email;
  - calling twice creates no extra rows or emails and returns `done`;
  - with more opted-in users than one call's limit, the first call returns `in_progress` and the next finishes, emailing each user once;
  - a batch that fails leaves the cursor where it was, and the retry uses the same idempotency key;
  - a user created after `announced_at` gets neither;
  - a held row lock makes a second call return `busy`;
  - deleting a user removes their release notification; existing tab notifications are untouched.

  Verify: the file passes against a local database.
- [ ] 5.3 Create `src/app/api/releases/announce/route.ts` (`POST` only): 404 without `RELEASE_ANNOUNCE_SECRET`; 403 when `VERCEL_ENV === "preview"`; 401 on a missing or wrong bearer token (`timingSafeEqual`); 400 on a body without a semver `version`; 409 `{ deployed }` when it isn't `release.version`; `nothing_to_announce` for a missing or null entry; otherwise `announceRelease` with `releaseEmail`. Add a route test for each status with `announceRelease` mocked. Verify: the tests pass, and a local `curl` with a dev secret announces to the console.

## 6. Reading and rendering

- [ ] 6.1 In `src/lib/queries.ts`, switch `getNotifications`, `getNotificationSummary`, and `getNotificationContext`'s tab lookups from inner to left joins on `events`, left join `releases`, and make `NotificationView.tab` nullable with a new `release?: { version, announcedAt }`. In `src/lib/notifications.ts`, left join `events` in `openNotification` and add the `release` case to `notificationPath` (`/whats-new#release-<version with dashes>`). Add `getAnnouncedReleases(limit = 50)`. Extend `src/lib/__tests__/notifications.integration.test.ts`: a release row is listed and counted, opening it marks it read and returns the `/whats-new` path, mark-all-read covers it, and tab notifications still read the same. Verify: the file passes against a local database.
- [ ] 6.2 In `src/components/notifications/notification-item.tsx`, render release items with no tab line (copy from 3.2). Extend the notifications markup test for a release item. Verify: `pnpm build`, `pnpm lint:ox`.
- [ ] 6.3 Create `src/components/releases/release-list.tsx` and `src/app/(app)/whats-new/page.tsx` (public, `AppFrame`, `metadata = meta.whatsNew`): announced releases newest first, each a section with its anchor id, `formatTimestampDay(announcedAt, SERVER_TIME_ZONE)`, the headline, and the items; skip releases without notes; empty state when none. Verify: signed out and signed in, the page renders without a redirect; an anchor link scrolls to its release.

## 7. Workflows

- [ ] 7.1 Create `.github/workflows/announce-release.yml` (`workflow_call` and `workflow_dispatch`, input `version`; secret `RELEASE_ANNOUNCE_SECRET`, variable `PRODUCTION_URL`): skip with a notice when either is unset; loop on 409 (sleep 30s, 20 minutes max), `in_progress` and `busy` (sleep 5s), stop on `done` and `nothing_to_announce`, fail on anything else. Never echo the secret.
- [ ] 7.2 In `.github/workflows/release.yml`: expose the `tag_name` output from the `release` job and add an `announce` job (`needs: release`, `if: release_created == 'true'`, `uses: ./.github/workflows/announce-release.yml`, the version without its `v`, the secret passed explicitly). Add the reminder step after release-please: when a release PR was opened or updated, read its version, check `src/content/en/releases.ts` on `main` for the key, read the PR's changelog section, and create or update one marked comment when the key is missing and the section has Features or Bug Fixes. Confirm the v5 action's output names in its README.

  Verify: `actionlint` (if available) passes; a `workflow_dispatch` run against production with a version that has no entry reports nothing to announce.

## 8. Privacy and docs

- [ ] 8.1 Update `src/content/en/privacy.ts` (and its "Last updated" date): Tab tells people about its own updates in the app; update emails go only to people who turn them on; Resend delivers them to the account's address with nothing about anyone's tabs; update notifications go with the account. Verify: `pnpm test` passes and the page reads correctly.
- [ ] 8.2 Update `AGENTS.md`:
  - the `releases` table and the notifications columns under the schema;
  - `src/lib/release-announcements.ts`, the `api/releases/announce` route, `/whats-new`, `components/releases/`, and `content/en/releases.ts` / `whats-new.ts`;
  - a release-notes paragraph under "Commits and branches": before merging a release PR with user-facing changes, add the version's entry (or `null`) to `releaseNotes` in a `docs(content)` PR, following the rules in 3.1;
  - a fourth access tier, machine calls, as in design.md;
  - `RELEASE_ANNOUNCE_SECRET` (Vercel Production and GitHub Actions only) and `PRODUCTION_URL`.

  Verify: each entry names files that exist.

## 9. Checks

- [ ] 9.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the full suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass, and the integration run is recorded in the PR's Testing Notes.
- [ ] 9.2 Check by hand in `pnpm dev` with two accounts (A with defaults, B opted in to Tab updates by email) and a local `RELEASE_ANNOUNCE_SECRET`:
  - `curl` the endpoint with the current version: both get a bell item, only B's email prints to the console, and it lists the sentences and links to `/whats-new` and the settings;
  - `curl` again: nothing new;
  - a wrong token, a wrong version, and no secret give 401, 409, and 404;
  - opening the item lands on the release on `/whats-new`; the item has no tab line;
  - the account card shows five rows with Tab updates' email box cleared by default;
  - at 390px the bell item, `/whats-new`, and the card fit.

  Verify: all of the above behave as described. Note the results in the PR's Testing Notes.

## Workflow follow-up

- Before the first announcing release: add `RELEASE_ANNOUNCE_SECRET` to Vercel Production and GitHub Actions secrets and `PRODUCTION_URL` as a repository variable (a human task).
- Archive the change with `/opsx:archive` after the implementation PR merges. This creates `openspec/specs/release-notes/` and updates `notifications`, `account-settings`, and `privacy-policy`.
- Later, separate changes if needed: `List-Unsubscribe` for release email, batched in-app fan-out for very large user counts, retention pruning.
