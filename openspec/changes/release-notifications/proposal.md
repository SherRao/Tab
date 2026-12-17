# Proposal

## Why

Tab ships often. release-please cut three releases on 2026-12-16 alone
(0.14.0, 0.14.1, 0.15.0), and each one is visible only as a version tag in
the footer and a GitHub changelog. Nobody using Tab hears that tabs can now
have a description or be handed to someone else unless they stumble on it.

The notifications system (bell, `/notifications`, notification emails, and
per-category settings) now gives Tab a way to tell people things. A release
that changed something for people should show up there too, but not as the
changelog: release-please writes for developers ("**event:** write groups and
claim approvals in one transaction ([#354]…)"), with scopes, PR numbers, and
commit links. People need one short headline and a few plain sentences about
what changed for them, and nothing at all for a release that only bumped
dependencies or reworded docs.

Writing those sentences by hand for every feature release is the step most
likely to be skipped. A model can make the first draft from the changelog it
already has, and the release PR is where a person reads that draft and merges
it, so nothing reaches users that a person has not approved.

## What Changes

- **Plain-language release notes, drafted by a workflow and reviewed in the
  release PR.** A new content module, `src/content/en/releases.ts`, maps a
  version to a headline and up to five short sentences ("You can add a short
  description to a tab."). On every push to `main`, after release-please, a
  `draft-notes` job in `release.yml` finds the open release PR, reads its
  changelog's Features and Bug Fixes, runs `anthropics/claude-code-action` with
  a fixed prompt to get a headline and sentences (billed to the maintainer's
  Claude subscription, not per token), checks the result with the same rules the
  content test uses, and commits the entry to the release PR's branch. The
  maintainer reviews that entry in the PR's diff and merges the PR, which is
  the only way it reaches `main`. A `docs(content)` change merged to `main`
  first also works, and the job then leaves that entry alone. A version with
  no entry, or with `null`, is not announced, so chore-, docs-, and
  refactor-only releases never notify.
- **Drafting failures fail closed.** If the draft fails validation twice, or
  the action run fails or is throttled by the subscription's rate limits, the
  job leaves no entry and posts one comment on the release PR saying the
  release will not be announced unless an entry is added. The release itself
  is not blocked, and the job exits 0.
- **Announcing a deployed release.** After the release workflow merges a tag
  into `live`, a new reusable workflow, `announce-release.yml`, calls
  `POST /api/releases/announce` on production with a shared secret and the
  released version. The endpoint answers "not deployed yet" until production
  runs that version, so the workflow waits for Vercel's build. Once it
  matches, it records the release once and notifies everyone; calling it
  again for the same version continues or does nothing. The same workflow can
  be run by hand for a version.
- **One notification per person per release.** A new `releases` table records
  each announced version once. Announcing inserts one `release` notification
  per existing account whose in-app setting for the new category is on, in a
  single statement, in the same transaction. The `notifications` table gains a
  nullable `release_id`, and `event_id` becomes nullable for this one type.
- **A new notification category, "Tab updates".** It joins the four existing
  categories on the account page's notifications card. Its defaults differ
  from the others: in the app on, by email **off**. Release emails go only to
  people who turn them on.
- **Release emails,** sent in batches through Resend with an idempotency key
  per batch and a cursor on the release, so a retried or concurrent call never
  emails the same person twice for one release. The email has the headline,
  the sentences as a list, a button to the new What's new page, and the link
  to the notification settings.
- **Bell, `/notifications`, and a new `/whats-new` page.** A release
  notification reads "What's new in Tab: {headline}" with no tab line, and
  opening it marks it read and goes to that release on `/whats-new`, a public
  page listing announced releases, newest first, with their date, headline,
  and sentences.
- **Privacy page and `AGENTS.md`** are updated in the same change for the
  notification and release-email disclosures. The drafting job adds no privacy
  disclosure, because it sends only public changelog text, through the action,
  to the model, and no user data (see design.md, Decision 2).

## Non-goals

- **No unreviewed machine-written text.** A model writes a draft only into the
  release PR's branch. The draft never reaches `main`, users, or email without
  a merge by a person. No model runs in the app, on a user's request, or in
  the announcement path.
- **No model input beyond the changelog.** The drafting job sends no user data,
  database content, or secrets to the model, and it treats commit titles and
  PR titles as untrusted text.
- **No change to how releases are cut.** release-please, its config, the
  changelog, the `live` merge, and Vercel's `live`-only deploys stay as they
  are. The GitHub release and `CHANGELOG.md` keep the developer text. The
  release PR gains one commit when a draft exists.
- **No announcements from previews or local builds** to real users. Only the
  production deployment, with the production secret, announces.
- **No back-fill.** Releases before this change are not announced, and people
  who sign up after a release don't get its notification. `/whats-new` shows
  every announced release to anyone.
- **No one-click unsubscribe or `List-Unsubscribe` header** (as in the
  notifications change). Release email is opt-in, and the email links to the
  switch. Revisit if release email volume grows.
- **No per-release targeting** (only some users, only owners, by locale).
  Everyone with an account is the audience.
- **No editing or retracting an announcement** after it went out. A wrong
  note is fixed in content (the bell and `/whats-new` read it live); emails
  already sent stay sent.
- **No retention pruning** of release notifications.

## Capabilities

### New Capabilities

- `release-notes`: how a release's plain-language notes are drafted from its
  changelog, reviewed in the release PR, validated, and published by merge;
  which releases are announced; the authenticated announcement endpoint and its
  idempotency; the workflows that call it and draft the notes; the public
  `/whats-new` page.

### Modified Capabilities

- `notifications`: a fifth category with its own defaults; release
  notifications in the bell, the page, and by email; where opening one goes;
  notification emails scoped to tab events.
- `account-settings`: the notifications card lists five categories and its
  copy may promise Tab updates.
- `privacy-policy`: the page discloses release notifications and the opt-in
  release email.

## Impact

- **Schema:** one migration. New `releases` table; `notifications` gains
  `release_id` (→ `releases`, cascade), `event_id` drops `NOT NULL`, the type
  check is replaced, and a partial unique index on `(user_id, release_id)` is
  added. `release` joins `NOTIFICATION_TYPES` and `releases` joins
  `NOTIFICATION_CATEGORIES`. No data is rewritten.
- **New code:**
  - `src/lib/release-announcements.ts`: `announceRelease(version)`, the
    one-time fan-out, and the email batches;
  - `src/lib/release-note-rules.ts`: `validateReleaseNote` and the semver key
    parser, shared by the content test and the drafting job (pure, no copy);
  - `src/lib/release-note-draft.ts`: the changelog section parser and the
    `releases.ts` entry writer (pure);
  - `src/app/api/releases/announce/route.ts`: the authenticated route;
  - `src/app/(app)/whats-new/page.tsx` and
    `src/components/releases/` (the release list);
  - `scripts/release-notes/apply.ts` (the drafting job's deterministic steps,
    run with `tsx`: read the changelog input, check and write the entry,
    comment; it calls no model) and `.github/release-notes/system-prompt.md`
    (the fixed instructions, passed to the action);
  - `src/content/en/releases.ts` (the notes) and copy in
    `src/content/en/notifications.ts`, `email.ts`, `account.ts`, `meta.ts`,
    and `privacy.ts`.
- **Changed code:** `notification-prefs.ts` (per-category defaults),
  `queries.ts` (left joins for tab-less notifications, `getAnnouncedReleases`),
  `notifications.ts` (`openNotification`, `notificationPath`),
  `notification-item.tsx` (no tab line), `email-html.ts` (an optional escaped
  list), and the notifications card.
- **Dependencies:** none added. The drafting job uses the
  `anthropics/claude-code-action` GitHub Action, referenced from the workflow,
  not installed as a package. No model SDK is added.
- **CI and secrets:**
  - `.github/workflows/release.yml` gains a `draft-notes` job (after
    release-please, on push to `main` and manual dispatch) and an `announce`
    job; new `.github/workflows/announce-release.yml`.
  - New secret `CLAUDE_CODE_OAUTH_TOKEN` in GitHub Actions only, created once
    by the maintainer with `claude setup-token` and read only by the action
    step in `draft-notes`. Never in Vercel, never `NEXT_PUBLIC_`, never in
    `.env.example`.
  - New secret `RELEASE_ANNOUNCE_SECRET` in GitHub Actions and in Vercel's
    **Production** environment only; new repository variable `PRODUCTION_URL`.
  - The drafting job pushes with the default `GITHUB_TOKEN` (no PAT or App
    token). It runs its own gates (content test and format check) before it
    pushes. See design.md, Decision 2, for what this implies for CI.
- **Cost:** no per-token charge. Each action run counts against the
  maintainer's Claude subscription usage and rate limits, so a busy release day
  can use a noticeable share of them. Unchanged input makes no run. Whether
  this use fits the subscription terms is the first open question in
  design.md. Per announced release, one `INSERT … SELECT`
  of one row per account, and one Resend batch call per 100 opted-in accounts.
  Nothing on page loads beyond the existing bell query.
- `AGENTS.md`, the specs named above.
