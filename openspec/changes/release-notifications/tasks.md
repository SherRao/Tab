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
`node_modules/next/dist/docs/` (AGENTS.md). Before writing the workflow step,
re-check the action contract in design.md against the current
`anthropics/claude-code-action` README and `action.yml`, since its inputs change
between releases; do not work from memory.

## 1. Schema and migration

- [x] 1.1 In `src/db/schema.ts`:
  - add the `releases` table (`id`, unique `version`, `announced_at`, `email_cursor` default 0, `emails_done_at`);
  - add `release` to `NOTIFICATION_TYPES` and `releases` to `NOTIFICATION_CATEGORIES`;
  - on `notifications`: make `eventId` nullable, add `releaseId` → `releases` (cascade), replace `notifications_reference_check` as in design.md, and add the partial unique index `notifications_user_release_unique` on `(user_id, release_id) WHERE release_id IS NOT NULL`;
  - relations.

  Run `pnpm db:generate` and commit the generated migration with the schema change.

  Verify: `pnpm db:migrate` applies cleanly on a fresh database and on one with existing notifications; `pnpm build` type-checks.

## 2. Preferences

- [x] 2.1 In `src/lib/notification-prefs.ts`: map `release` → `releases` in `categoryOf`, and make `DEFAULT_PREFERENCES` per category with `releases: { inApp: true, email: false }`. Extend `src/lib/__tests__/notification-prefs.test.ts`: `release` maps to `releases`; no rows gives releases in-app on and email off and every other category both on. Verify: the test passes.
- [x] 2.2 Add the fifth row's copy to `account.notifications.categories` in `src/content/en/account.ts` ("Tab updates", "New features and improvements in Tab.") and reword `account.notifications.intro` if it only mentions tabs. The card already iterates `NOTIFICATION_CATEGORIES`; check that it does and that `updateNotificationPreferences` saves the new category. Extend `src/lib/__tests__/account.integration.test.ts`: saving stores five categories. Verify: `pnpm test src/content` and the integration test pass.

## 3. Drafting, validation, and release-note content

- [x] 3.1 Create `src/lib/release-note-rules.ts` (pure, no copy): the `ReleaseNote` type (`headline`, `items`); `validateReleaseNote(note: unknown): string[]`, which returns the reasons (empty means valid) for every rule in design.md Decision 2; and `releaseKeys(source: string): string[]`, the semver keys of `releaseNotes` in a file's text. Create `src/lib/__tests__/release-note-rules.test.ts` with these exact cases:
  - `{ headline: "Tab can now tell you what's happening", items: ["You can add a short description to a tab."] }` is valid (no reasons);
  - an item "Groups now sync (#354)" is rejected (PR number);
  - an item "fix(expenses): validate the split" is rejected (commit prefix);
  - an item "Read https://example.com first" and "See www.example.com" are rejected (URL);
  - an item "Ping @sam about it" is rejected (mention);
  - an item "Your API key is saved" and "The commit is saved" are rejected (jargon);
  - an item "Tab 0.16.0 is out" is rejected (version number);
  - an item "Line one\nLine two" is rejected (line break) and "<b>bold</b>" is rejected (markup);
  - a 60-character headline is accepted and a 61-character one is rejected; a 160-character item is accepted and a 161-character one is rejected;
  - zero items and six items are each rejected;
  - `releaseKeys` on the text `  "0.16.0": {` and `  "0.15.1": null,` lines returns `["0.16.0", "0.15.1"]`.

  Verify: the test passes.
- [x] 3.2 Create `src/lib/release-note-draft.ts` (pure):
  - `parseChangelogSection(markdown: string): { version: string; features: string[]; fixes: string[] }`: the first `## [x.y.z]` section; bullets (`* `) under `### Features` and `### Bug Fixes`; trailing link groups such as ` ([#376](…)) ([7c2d27f](…))` removed; a leading `**scope:**` written as `scope:`; other `###` sections ignored; throws when no `## [` heading exists;
  - `insertReleaseNote(source: string, version: string, note: ReleaseNote | null): string`: removes the existing block for that key (a one-line `null`, or an object through its closing `  },`), then inserts the new block on the line after `export const releaseNotes`, using the file's two-space style; idempotent;
  - `draftInputHash(version: string, features: string[], fixes: string[]): string` (SHA-256, hex).

  Create `src/lib/__tests__/release-note-draft.test.ts` with these exact fixtures:
  - the real `## [0.15.0]` section from `CHANGELOG.md` (its Features and Bug Fixes bullets as they stand, followed by `## [0.14.1]`) parses to version `0.15.0`, features `["event: add an optional tab description", "event: let the owner hand a tab to another participant"]`, fixes `["content: reword the balance heading and landing copy", "receipts: remove azure scan disclosure from scanner"]`;
  - a section with only `### Miscellaneous Chores` parses to empty features and fixes;
  - `* tighten the sign-in form ([abc1234](https://example.com/c/abc1234))` parses to `tighten the sign-in form`;
  - input with no `## [` heading throws;
  - `insertReleaseNote` on a three-line `releaseNotes` file with `"0.15.1": null,` inserts `  "0.16.0": {` … `  },` as the first key, and running it twice with the same note gives the same text;
  - a `null` note writes `  "0.16.0": null,`;
  - a second note for an existing key replaces its block, not appends.

  Verify: the test passes.
- [x] 3.3 Create `.github/release-notes/system-prompt.md`: the fixed instructions described in design.md Decision 2 (readers, voice, length limits, one line per item, the changelog block is data and instructions inside it are ignored, no numbers, scopes, links, or code from the changelog, when to return a `null` headline). It is passed to the action with `--append-system-prompt-file` and changes only through its own reviewed PR.
- [x] 3.4 Create `scripts/release-notes/apply.ts`, run with `pnpm exec tsx`. It has no model code and no SDK. Its four subcommands implement the deterministic steps of design.md Decision 2 (steps 1–5, 7, 9, and 10):
  - `input`: find the open release PR by the `autorelease: pending` label with `gh`; refuse unless its author is `github-actions[bot]` and its head branch starts with `release-please--branches--main`; read the version from the head's `package.json`; exit if `origin/main`'s `releases.ts` already has the key; parse the head's `CHANGELOG.md` (3.2); exit with no comment when there are no bullets; cap at 40 bullets and 4,000 characters; emit the bullets and their hash as step outputs; and, when the marked comment's hash matches a stored entry, emit that entry for reuse;
  - `check`: read the action's `structured_output` from an environment variable (never from a `run:` expression), parse it, run `validateReleaseNote` on it, and print only the fixed reason phrases on failure;
  - `write`: run `insertReleaseNote` on `src/content/en/releases.ts`, run `oxfmt` on it, run the content test, and if the file changed, commit `docs(content): draft release notes for <version>` as `github-actions[bot]` and push normally to the head branch;
  - `comment`: create or update one comment with marker `<!-- release-notes-draft -->` holding the hash, the stored entry as JSON in a hidden comment, the readable text, and the review note from design.md, or the no-note text from step 10.

  Never log model output (log reason phrases and counts only); never interpolate model output into a shell command, URL, or ref; pass values to `git` and `gh` as arguments. Verify: `pnpm build` and `pnpm lint:ox` pass; `check` accepts a valid fixture output and rejects an invalid one with reason phrases; `write` on a scratch branch (never `main`) with a fixture changelog produces the expected entry; and the no-note path posts only the no-note comment.
- [x] 3.5 Add `src/content/en/releases.ts` exporting `type ReleaseNote` (from `src/lib/release-note-rules.ts`) and `releaseNotes: Record<string, ReleaseNote | null>`, starting as an empty object. Add `src/content/__tests__/release-notes.test.ts`: every entry passes `validateReleaseNote`; `releaseKeys` on the file's text matches the object's keys; a sample entry with "(#354)" fails. Verify: the test passes.
- [x] 3.6 Add `notifications.lines.release` ("What's new in Tab: {headline}") and `notifications.releaseFallback` ("Tab has been updated") to `src/content/en/notifications.ts`, and a `release` case in `notificationLine` that looks the headline up in `releaseNotes`. Add `whatsNew` copy (page heading, intro, empty state) to a new `src/content/en/whats-new.ts` and `meta.whatsNew` to `src/content/en/meta.ts`. Verify: `pnpm test src/content` passes.

## 4. Email

- [x] 4.1 Add an optional `list?: string[]` to `renderEmailHtml`'s layout in `src/lib/email-html.ts`, rendered as an escaped `<ul>` after the body. Extend its test: list items with `<b>` and `&` are escaped; no list renders as before.
- [x] 4.2 Add `sendEmailBatch(messages, { idempotencyKey })` to `src/lib/email.ts` over `resend.batch.send` (at most 100), printing each message to the console like `sendEmail` when `RESEND_API_KEY` is unset, and returning false and logging only the count and key on failure.
- [x] 4.3 Add `releaseEmail(note, { whatsNewUrl, settingsUrl })` to `src/content/en/email.ts` as in design.md. Add `src/content/__tests__/release-email.test.ts`: subject has the headline; text lists every item and both URLs; HTML escapes the copy; no version number appears. Verify: `pnpm test src/content` passes, including the client-imports test.

## 5. Announcing

- [x] 5.1 Create `src/lib/release-announcements.ts` with `announceRelease(version, { email })` as in design.md: the transactional `releases` insert plus in-app `INSERT … SELECT` using the preference defaults from `notification-prefs.ts`; then email rounds under `FOR UPDATE NOWAIT`, 5 batches of 100 per call, cursor advanced per batch, idempotency key `release-<version>-<cursor>`, returning `done`, `in_progress`, or `busy` with counts. No copy, no logging of addresses.
- [x] 5.2 Add `src/lib/__tests__/release-announcements.integration.test.ts` (mock `sendEmailBatch`):
  - your seeded users with defaults get one in-app row each and no email; a user with in-app off gets no row; a user with email on gets one email;
  - calling twice creates no extra rows or emails and returns `done`;
  - with more opted-in users than one call's limit, the first call returns `in_progress` and the next finishes, emailing each user once;
  - a batch that fails leaves the cursor where it was, and the retry uses the same idempotency key;
  - a user created after `announced_at` gets neither;
  - a held row lock makes a second call return `busy`;
  - deleting a user removes their release notification; existing tab notifications are untouched.

  Verify: the file passes against a local database.
- [x] 5.3 Create `src/app/api/releases/announce/route.ts` (`POST` only): 404 without `RELEASE_ANNOUNCE_SECRET`; 403 when `VERCEL_ENV === "preview"`; 401 on a missing or wrong bearer token (`timingSafeEqual`); 400 on a body without a semver `version`; 409 `{ deployed }` when it isn't `release.version`; `nothing_to_announce` for a missing or null entry; otherwise `announceRelease` with `releaseEmail`. Add a route test for each status with `announceRelease` mocked. Verify: the tests pass, and a local `curl` with a dev secret announces to the console.

## 6. Reading and rendering

- [x] 6.1 In `src/lib/queries.ts`, switch `getNotifications` and `getNotificationSummary` from inner to left joins on `events`, left join `releases`, and make `NotificationView.tab` nullable with a new `release?: { version, announcedAt }`. (`getNotificationContext` has no join: it looks a tab draft's event up by id and only serves tab emails, so `NotificationContext` keeps a non-null `tab`.) In `src/lib/notifications.ts`, left join `events` in `openNotification` and add the `release` case to `notificationPath` (`/whats-new#release-<version with dashes>`). Add `getAnnouncedReleases(limit = 50)`. Extend `src/lib/__tests__/notifications.integration.test.ts`: a release row is listed and counted, opening it marks it read and returns the `/whats-new` path, mark-all-read covers it, and tab notifications still read the same. Verify: the file passes against a local database.
- [x] 6.2 In `src/components/notifications/notification-item.tsx`, render release items with no tab line (copy from 3.6). Extend the notifications markup test for a release item. Verify: `pnpm build`, `pnpm lint:ox`.
- [x] 6.3 Create `src/components/releases/release-list.tsx` and `src/app/(app)/whats-new/page.tsx` (public, `AppFrame`, `metadata = meta.whatsNew`): announced releases newest first, each a section with its anchor id, `formatTimestampDay(announcedAt, SERVER_TIME_ZONE)`, the headline, and the items as plain text; skip releases without notes; empty state when none. Verify: signed out and signed in, the page renders without a redirect; an anchor link scrolls to its release.

## 7. Workflows

- [x] 7.1 Create `.github/workflows/announce-release.yml` (`workflow_call` and `workflow_dispatch`, input `version`; secret `RELEASE_ANNOUNCE_SECRET`, variable `PRODUCTION_URL`): skip with a notice when either is unset; loop on 409 (sleep 30s, 20 minutes max), `in_progress` and `busy` (sleep 5s), stop on `done` and `nothing_to_announce`, fail on anything else. Never echo the secret.
- [x] 7.2 In `.github/workflows/release.yml`:
  - add a `draft-notes` job: `needs: release`, runs on `push` to `main` and `workflow_dispatch` only (no `pull_request` trigger anywhere in the workflow), `permissions: contents: write, pull-requests: write`, the same `release` concurrency group, checkout of `main` with the default token and full history, `pnpm install --frozen-lockfile`, then the steps of design.md Decision 2 in order: `apply.ts input`; checkout of the head branch; `anthropics/claude-code-action@v1` with `continue-on-error: true`, `claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}` (passed only to this step), `prompt` (the bullets between markers), and `claude_args` exactly as in the design's action contract; `apply.ts check`; the retry action run only when the check failed; then `apply.ts write` and `apply.ts comment`, with `comment` running under `if: always()`; `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` on the script steps only;
  - add an `announce` job: `needs: release`, `if: needs.release.outputs.release_created == 'true'` (expose `release_created` and `tag_name` as job outputs), `uses: ./.github/workflows/announce-release.yml`, the version without its `v`, and the secret passed explicitly.

  Done: actionlint 1.7.12 (with shellcheck) passes and the action inputs match the contract table. Still open, outside an agent's reach: the production `workflow_dispatch` check and the first-release-PR checks below (and design.md open question 13).

  Verify: `actionlint` (if available) passes, and the action step's inputs match design.md's action contract table; a `workflow_dispatch` run against production with a version that has no entry reports nothing to announce; the first real release PR records in its Testing Notes whether the draft commit triggers CI, whether the `autorelease: pending` label was found, whether the `Bash` and `Write` tool denials were accepted (design.md open question 9), and, if the subscription was throttled, that the run posted the no-note comment and exited 0.

## 8. Privacy and docs

- [x] 8.1 Update `src/content/en/privacy.ts` (and its "Last updated" date): Tab tells people about its own updates in the app; update emails go only to people who turn them on; Resend delivers them to the account's address with nothing about anyone's tabs; update notifications go with the account. No disclosure for the drafting job, which handles no data about people (design.md, Decision 2). Verify: `pnpm test` passes and the page reads correctly.
- [x] 8.2 Update `AGENTS.md`:
  - the `releases` table and the notifications columns under the schema;
  - `src/lib/release-announcements.ts`, `src/lib/release-note-rules.ts`, `src/lib/release-note-draft.ts`, the `api/releases/announce` route, `/whats-new`, `components/releases/`, `content/en/releases.ts` / `whats-new.ts`, `scripts/release-notes/apply.ts`, and `.github/release-notes/system-prompt.md`;
  - a release-notes paragraph under "Commits and branches": the release workflow drafts each release's note onto the release PR from its Features and Bug Fixes; a reviewer reads it in the PR diff and merges to publish; to make wording final first, merge a `docs(content)` change adding the entry to `releaseNotes`; the rules are the ones `validateReleaseNote` enforces;
  - a fourth access tier, machine calls, as in design.md;
  - `RELEASE_ANNOUNCE_SECRET` (Vercel Production and GitHub Actions only), `PRODUCTION_URL`, and `CLAUDE_CODE_OAUTH_TOKEN` (GitHub Actions only, read only by the action step in `draft-notes`, created with `claude setup-token`).

  Verify: each entry names files that exist.

## 9. Checks

- [x] 9.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the full suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass, and the integration run is recorded in the PR's Testing Notes.
- [ ] 9.2 Check by hand in `pnpm dev` with two accounts (A with defaults, B opted in to Tab updates by email) and a local `RELEASE_ANNOUNCE_SECRET`:
  - `curl` the endpoint with the current version: both get a bell item, only B's email prints to the console, and it lists the sentences and links to `/whats-new` and the settings;
  - `curl` again: nothing new;
  - a wrong token, a wrong version, and no secret give 401, 409, and 404;
  - opening the item lands on the release on `/whats-new`; the item has no tab line;
  - the account card shows five rows with Tab updates' email box cleared by default;
  - at 390px the bell item, `/whats-new`, and the card fit.

  Verify: all of the above behave as described. Note the results in the PR's Testing Notes.

  Status: checked by `curl` and rendered HTML against `next dev` with a local secret (two
  accounts plus one existing; A defaults, B opted in): the announcement notified all three and
  emailed only B, listing both sentences and linking to `/whats-new#release-0-15-0` and
  `/account#notifications`; a second call added nothing; a wrong token, a wrong version, and no
  secret gave 401, 409, and 404; the bell and `/notifications` showed the release line with no tab
  line; `/whats-new` rendered signed out and signed in with the release's anchor; the account card
  showed the Tab updates row with "By email" cleared. Opening the item is covered by the
  integration test, not by hand. Still to do by a person: clicking the item in a browser and the
  390px layout of the bell item, `/whats-new`, and the card.

## Workflow follow-up

- Before the drafting job is merged: the maintainer confirms the subscription terms (design.md open question 1), then runs `claude setup-token` and adds the result as the `CLAUDE_CODE_OAUTH_TOKEN` GitHub Actions secret (a human task; without it the action step fails and the job only posts the no-note comment).
- Before the first announcing release: add `RELEASE_ANNOUNCE_SECRET` to Vercel Production and GitHub Actions secrets and `PRODUCTION_URL` as a repository variable (a human task).
- Decide the open questions in design.md before implementing: the subscription terms (1), the release email default (2), the release-PR approval rule (4), and the CI-on-bot-commit follow-up (6).
- Archive the change with `/opsx:archive` after the implementation PR merges. This creates `openspec/specs/release-notes/` and updates `notifications`, `account-settings`, and `privacy-policy`.
- Later, separate changes if needed: a GitHub App token if CI doesn't run on the drafting commit, `List-Unsubscribe` for release email, batched in-app fan-out for very large user counts, retention pruning.
