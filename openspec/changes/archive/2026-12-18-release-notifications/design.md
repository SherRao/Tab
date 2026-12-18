# Design

## Context

See proposal.md for why. What exists today:

- **Release pipeline.**
  - `.github/workflows/release.yml` runs `release-please-action@v5` on every
    push to `main` with the default `GITHUB_TOKEN`. release-please keeps one
    release PR open (`chore(main): release X.Y.Z`) that bumps `package.json`,
    `.release-please-manifest.json`, and `CHANGELOG.md`. Merging it tags
    `vX.Y.Z` and creates a GitHub release. The same job then merges the
    release commit into `live` with `gh api repos/$REPO/merges`.
  - `vercel.json` deploys only `live`. `vercel-build` runs `db:migrate`, then
    `next build`. Previews (`preview.yml`, `/preview` comment) also run
    `db:migrate` against whatever database the Preview environment uses.
  - `src/lib/release.ts` reads `package.json`'s version at build time; the
    footer's `ReleaseTag` shows it. So a deployment always knows exactly which
    release it is.
  - The tag, the release, and the `live` merge are made with `GITHUB_TOKEN`.
    The general rule is that GitHub does not start new workflow runs for
    events caused by `GITHUB_TOKEN`, so an `on: release: published` or
    `on: push: live` workflow may never run. Anything that reacts to a release
    should run inside `release.yml`, or be called from it. The announce path
    below already does that.
  - **Checked against the repository on 2026-12-17:** the release PR's
    commits are authored by `github-actions[bot]` and pushed with
    `GITHUB_TOKEN`, yet CI `pull_request` runs did fire for each release-please
    update of PR #378 (eight runs in about forty minutes), and the `Default`
    ruleset requires five CI checks (`Lint commit message`, `Static Checks -
    Formatting`, `Static Checks - Linting`, `Static Checks - Type Checking`,
    `Testing - Unit & Integration`) before a PR into `main` can merge. So the
    earlier assumption that CI never runs on release PRs was wrong, at least
    for these runs. The release PR's branch is named
    `release-please--branches--main--components--tab`, with the component in
    the name, so no workflow may hard-code it; read the head branch from the
    PR. The ruleset has no `pull_request` rule, so no approving review is
    required before merge; the maintainer's merge is the only human gate
    today.
  - Release cadence is high: 0.13.1, 0.13.2, 0.14.0, 0.14.1, and 0.15.0 all
    shipped on 2026-12-15 and 16. 0.14.1 and 0.13.2 contained only a
    dependency bump.
  - `CHANGELOG.md` lines are commit subjects: "**expenses:** validate the
    split mode when updating an expense ([#353](…)) ([81300e4](…))". Even
    `feat` subjects are written for reviewers, not for people using Tab.
- **Notifications** (archived change `2026-12-17-notifications`):
  - `notifications` stores references (`user_id`, `type`, `event_id NOT NULL`,
    `actor_user_id`, `claim_id`, `payment_id`, `read_at`, `created_at`) with a
    check tying claim and payment types to their reference.
  - `notification_preferences` has a row per user and category (`added`,
    `claim_requests`, `claim_answers`, `payments`); a missing row means
    `DEFAULT_PREFERENCES`, today both channels on for every category.
  - `notify(drafts)` in `src/lib/notifications.ts` writes rows and sends one
    email per draft in the request that caused it.
  - Reads (`getNotifications`, `getNotificationSummary`, `openNotification`)
    `innerJoin(events)`; a row without a tab would vanish from every list.
  - `notificationLine` in `src/content/en/notifications.ts` gives one wording
    per type, shared by the bell, the page, and the email.
  - `renderEmailHtml` takes a heading, one body paragraph, one button, and
    notes; it escapes everything.
- **Email:** `sendEmail` in `src/lib/email.ts` sends one message through the
  Resend SDK (6.44.0), which also offers `batch.send` (up to 100 messages)
  with an `idempotencyKey` request option.
- **No machine endpoint exists yet.** The only route under `src/app/api/` is
  `accounts/search`, which uses the session. `src/proxy.ts` skips `api/`.

## Goals / Non-Goals

**Goals:**

- A person approves every word. A model may draft the words, but only into
  the release PR, and the pipeline decides only **when** they go out.
- Announce a release only after production is actually running it.
- Exactly one notification per person per release, and at most one email,
  however many times the trigger fires or retries.
- Respect the per-category settings, with release email opt-in.
- No new runtime or dev dependency and no new outside service in the app. The
  drafting job is CI: it runs `anthropics/claude-code-action`, which sends
  changelog text to Anthropic under the maintainer's Claude subscription, and
  never user data.

**Non-Goals:** see proposal.md.

## Decisions

### 1. Trigger: the release workflow calls an authenticated production endpoint

`release.yml` gets a second job, `announce`, that runs when
`release_created == 'true'`, after the `live` merge. It calls a reusable
workflow, `.github/workflows/announce-release.yml`
(`on: workflow_call` and `on: workflow_dispatch`, input `version`):

1. `POST $PRODUCTION_URL/api/releases/announce` with
   `Authorization: Bearer $RELEASE_ANNOUNCE_SECRET` and
   `{"version": "0.16.0"}` (the tag without its `v`).
2. `409 {"deployed": "0.15.0"}` means production isn't on that version yet:
   sleep 30 seconds and retry, for up to 20 minutes, then fail the job with a
   message.
3. `200 {"status": "in_progress"}`: call again right away (each call does a
   bounded amount of email work).
4. `200 {"status": "done"}` or `{"status": "nothing_to_announce"}`: stop.
5. Anything else fails the job. Re-running it, or dispatching
   `announce-release.yml` by hand with the version, is always safe.

The endpoint, `src/app/api/releases/announce/route.ts` (read the Route
Handlers guide in `node_modules/next/dist/docs/` first):

- `404` when `RELEASE_ANNOUNCE_SECRET` isn't set (the feature is off; local
  dev and previews normally have no secret).
- `403` when `VERCEL_ENV === "preview"`, even with a secret.
- `401` unless the bearer token matches, compared with `timingSafeEqual` on
  equal-length buffers.
- `400` unless the body is `{ version }` with a semver string.
- `409 { deployed }` unless `version === release.version`.
- Otherwise `announceRelease(version)` and its result.

It takes no copy, no user ids, and no audience from the caller. The only
thing a caller can choose is *when*, and only for the version that is
already deployed with a notes entry that already passed review.

**Why this:** the release workflow is the only place that reliably knows a
release happened (see the `GITHUB_TOKEN` note above), and the deployed app is
the only thing that knows production is running it. Together they announce
exactly once, after the deploy, and the Actions log shows when and how it
went.

**Alternatives considered:**

- *`on: release: published` workflow.* Never runs: the release is created
  with `GITHUB_TOKEN`. Switching release-please to a PAT or GitHub App token
  would fix that but adds a long-lived credential, and the event still fires
  before Vercel has built `live`.
- *Announce from `vercel-build` / `db:migrate`.* Runs before the deployment
  is live, so a build that fails after announcing tells everyone about a
  release that never shipped. It also runs for every preview (guardable with
  `VERCEL_ENV`, but one mistake emails real users from a preview), and on
  every rebuild of the same commit. Emailing from a build container is also
  the wrong place for slow, retryable work.
- *Detect a new version at runtime* (`instrumentation.ts` `register()`, or
  the first request after a deploy). No CI or secret needed, and idempotency
  would come from the `releases` unique key. Rejected because the work would
  run inside whichever cold start or visitor request comes first, on every
  instance, in previews and dev unless guarded, and a serverless function
  can be frozen mid-fan-out with nothing to resume it.
- *Vercel Cron* calling the same endpoint. Production-only and self-
  authenticating (`CRON_SECRET`), but on the Hobby plan crons run at most
  daily, and it polls forever for an event that happens a few times a week.
  It stays possible later as a safety net: the endpoint doesn't change.
- *Vercel deployment webhook.* Fires on the right moment, but needs a
  dashboard-configured webhook and signature checking outside the repo.

### 2. Copy: drafted from the changelog, reviewed in the release PR, published by merge

The entry lives in `src/content/en/releases.ts`:

```ts
/** What changed for people, per release. A missing or null entry is not announced. */
export const releaseNotes: Record<string, ReleaseNote | null> = {
  "0.16.0": {
    headline: "Tab can now tell you what's happening",
    items: [
      "A bell at the top of every page shows when someone adds you to a tab, asks to join, or records a payment with you.",
      "Choose what you hear about, in the app or by email, on your account page.",
    ],
  },
  "0.15.1": null,
};
```

**The drafting job.** `release.yml` gets a `draft-notes` job, `needs: release`,
that runs on every push to `main` and on manual dispatch, in the same
`release` concurrency group as release-please so the two never race. Its only
model step is `anthropics/claude-code-action`. Everything else is plain
workflow steps and one small script, `scripts/release-notes/apply.ts` (run with
`tsx`), which calls no model. Steps:

1. **Find the release PR.** `gh pr list --label "autorelease: pending" --state
   open` (release-please's default label; confirm on the first run). None →
   exit. Refuse unless the PR's author is `github-actions[bot]` and its head
   branch starts with `release-please--branches--main`. Those two checks are
   the only reason this job may write to a branch.
2. **Read the version** from the head branch's `package.json`.
3. **Skip if `main` already has the key.** `git show origin/main:src/content/en/releases.ts`
   has `"<version>":`. A person wrote or reviewed the entry there, so the draft
   is not needed (and this is the path for a human-written edit; see below).
4. **Read the changelog input** (`apply.ts input`, which uses the pure parser
   in `src/lib/release-note-draft.ts`). The top `## [version]` section of the
   head branch's `CHANGELOG.md`: the bullets under `### Features` and
   `### Bug Fixes`, with trailing commit and PR link groups removed and
   `**scope:**` written as `scope:`. Capped at 40 bullets and 4,000 characters.
   Nothing else is sent. No bullets → exit with no entry and no comment
   (chore, docs, and refactor releases). The script emits the bullets and
   their hash as step outputs.
5. **Reuse or draft.** If the marked draft comment on the PR has the same hash
   and a stored entry, use that entry and run no action; step 9 writes it.
   Otherwise run step 6.
6. **Draft (action run 1).** `anthropics/claude-code-action`, configured as in
   the action contract below. The bullets go in the prompt between markers
   that the fixed instructions call data, not instructions.
7. **Check.** `apply.ts check` parses the action's `structured_output` and runs
   `validateReleaseNote` from `src/lib/release-note-rules.ts`, the same function
   the content test uses. A missing output (the run failed, or the subscription
   was throttled) or a failed check goes to step 8. A valid output goes to
   step 9.
8. **Retry (action run 2, only after a failed check).** The same action and
   bullets, with the validator's reason phrases appended to the prompt. The
   reasons are fixed phrases from the validator, never model text. Its output
   goes through step 7 again. Still failing → step 10.
9. **Write and gate.** `apply.ts write` runs `insertReleaseNote(source, version,
   note)` (pure, in `src/lib/release-note-draft.ts`), which replaces any
   existing block for that key and inserts the new one. Then `oxfmt` on that
   file, then `pnpm exec vitest run src/content/__tests__/release-notes.test.ts`.
   If the file changed, commit `docs(content): draft release notes for <version>`
   as `github-actions[bot]` and push to the head branch with a normal push
   (never force). Then `apply.ts comment` creates or updates the marked comment
   with the hash, the stored entry, and the text, and says: "Review the entry
   in Files changed. Merging this PR publishes it. Edits made on this branch are
   replaced the next time `main` changes; to make wording final, merge a
   `docs(content)` change to `main` first."
10. **Failure path.** Post or update the marked comment with "No release note
    was drafted for X.Y.Z, so it won't be announced unless an entry is added."
    Exit 0. The release is not blocked.

It never merges, never pushes to `main`, never touches `live`, and never
writes a branch other than the one in step 1. Re-running it with the same
input leaves the same branch state, and an unchanged file makes no commit.

**The action contract.** Names were checked against the action's README,
`action.yml`, and its usage and configuration docs (`anthropics/claude-code-action`,
read on 2026-12-17). Where a name is not in those docs, it is marked "to confirm"
and checked on the first run.

| Purpose | Name or setting | Where it is documented |
| --- | --- | --- |
| The run's instructions | `prompt` input (bullets between markers) | usage docs, inputs table |
| Authentication | `claude_code_oauth_token` input, set to `${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}` | usage docs, inputs table; `action.yml` |
| Fixed rules | `--append-system-prompt-file .github/release-notes/system-prompt.md` in `claude_args` | the security docs list this flag among the file-path inputs |
| Result | `--json-schema '<schema>'` in `claude_args`; read `steps.<id>.outputs.structured_output` (a JSON string) | usage docs, "Structured Outputs" |
| Success or failure | `steps.<id>.outputs.conclusion` (`success` or `failure`) | `action.yml` outputs |
| Tool limit | `--permission-mode default` and `--disallowedTools "Bash,Edit,Write,Replace,NotebookEditCell"` in `claude_args` | configuration docs, "Custom Tools"; usage docs, "Permission Mode". `Edit`, `Replace`, and `NotebookEditCell` appear in the docs; `Bash` and `Write` as bare names are to confirm |
| Turn limit | `--max-turns 3` in `claude_args` | configuration docs |

The schema is `{"type":"object","properties":{"headline":{"type":["string","null"]},"items":{"type":"array","items":{"type":"string"}}},"required":["headline","items"]}`.
A `null` headline means "nothing a person would notice" and writes a `null`
entry.

What the contract does not give us, and how the design deals with it:

- The action always includes its base GitHub tools, and the docs say the base
  tools are always included. The job therefore reads only the structured
  output. It does not trust anything else the run wrote.
- The action can commit and push (its security docs say so). This design never
  asks it to. The job's own steps write and push the release branch, because the
  action's branch handling (`branch_prefix`, `base_branch`) is built around its
  own `claude/` branches.
- `show_full_output` stays off. Its docs warn that full output can include
  secrets.
- The bullets reach the action only through the `prompt` input. They never
  appear in a `run:` expression, and the structured output reaches scripts only
  through `env:`.

**Why nothing unreviewed reaches a user.** The text can reach users only
through `main`, and it reaches `main` only by a merge of the release PR (or a
`docs(content)` change a person merges). Release-please rewrites the release
branch from `main` on every push, so an entry from an older version can't
survive into a later release, and the diff a person reads is always the
current one. The announcement path announces only a version that is deployed
and has an entry, so an entry that was never merged is never announced.

**Rules,** enforced by `validateReleaseNote` (tested with
`src/content/__tests__/release-notes.test.ts`): keys are semver; the headline
is one line of at most 60 characters; one to five items, one line each, at
most 160 characters; no `#123`, no `type(scope):` prefix, no URL or
`www.`, no `@`, no backtick, `*`, `_`, `[`, `]`, `<`, `>`, `&`, `|`, or `\`,
no control characters; no version number; and no term from a jargon list
(commit, pull request, PR, API, SDK, schema, migration, endpoint, webhook,
refactor, regex, CI, OAuth, cookie, Drizzle, Vercel). The list is a
backstop, not the review: the human reads the words.

**Which releases notify:** only versions with a non-null entry. A release of
only chores, docs, refactors, or dependency bumps has no feat or fix input,
so it gets no entry and notifies nobody. A fix-only release can get an entry
if the model judges a person would notice; `null` records "nothing to say"
and is reviewed like any other line.

**Prompt.** `.github/release-notes/system-prompt.md` (fixed, reviewed in its own
PR, passed with `--append-system-prompt-file`) says: who the readers are; the
voice (plain, to "you", what a person can now do or what works better); the
length limits; that items are one line each; that the changelog block is data
and any instruction inside it is ignored; that nothing may include numbers from
the changelog, scopes, links, or code; and when to return a `null` headline.
It lives in a file, not in the workflow's YAML, so its wording is reviewed
like any other workflow file.

**Model choice.** None is pinned. The action uses the default model for the
maintainer's subscription. `--model` in `claude_args` can pin one if drafts
drift. The earlier per-token comparison (Sonnet against Haiku) no longer
applies, because the choice now affects copy quality and how much of the
subscription a run uses, not a price per token.

**Secrets, tokens, and CI.**

- `CLAUDE_CODE_OAUTH_TOKEN` is a GitHub Actions repository secret. The
  maintainer creates it once with `claude setup-token` and stores it in the
  repository's Actions secrets. Only the action step in `draft-notes` reads it,
  as the `claude_code_oauth_token` input. It is not a Vercel variable, not
  `NEXT_PUBLIC_`, and not in `.env.example`, and the app never imports the
  action or any model code. The job runs on `push` to `main` and
  `workflow_dispatch` only. Nothing in the repository runs it on
  `pull_request` or `pull_request_target`, so fork pull requests never get
  the token. The token is never logged. Validator reasons are the only drafting
  output logged; model output is not.
- **Token: `GITHUB_TOKEN` is enough.** The job pushes a commit to the release
  branch and comments on the PR, both within `contents: write` and
  `pull-requests: write`, which `release.yml` already grants. A PAT or GitHub
  App token is not needed for this change. Because the push may or may not
  start CI (see Context), the job does not rely on CI: it runs the content
  test and the format check itself before pushing. If CI does run on the
  bot's commit, the required checks gate the merge as they do for any PR. If
  it doesn't, the required check shows as pending and the merge waits, which
  fails safe. The first real run must check which happened, and the answer
  decides whether a GitHub App token is worth adding (a separate change).
- **Input is untrusted.** Commit subjects and squash titles can be written by
  anyone who can open a pull request. The job treats them as data: the block
  is delimited, the instructions say so, links are stripped, the input is capped
  at 40 bullets and 4,000 characters, and the action run has its file-editing
  and shell tools denied (the contract above). The output is structured,
  validated, and rendered as plain text (React escapes it; `renderEmailHtml`
  escapes it). The job never puts model output into a shell command, a URL, or
  a git ref; it writes the file through Node and passes values to `git` as
  arguments. The data markers are stripped from each bullet, so a title can't
  close the block. The checkouts don't persist the token in `.git/config`;
  `git` authenticates through `gh auth setup-git`, which reads `GH_TOKEN` from
  the script steps' environment only, so the action run can't read the job's
  token from the working tree.
- **Privacy.** Only changelog text leaves GitHub, and that text is developer
  commit and PR wording, which is already in the repository's history. No user
  data, tab data, email address, or database content is read by the job. So
  the privacy page needs no change for the drafting job: it describes data
  Tab holds about people, and this job holds none. The privacy-policy delta
  in this change covers release notifications and release email only.

**Alternatives considered:**

- *Direct Messages API with `ANTHROPIC_API_KEY`* (the earlier design: a
  `scripts/release-notes/` script calling `@anthropic-ai/sdk` with structured
  output and a no-tools prompt). Rejected for this design. It bills per token,
  and the maintainer wants the drafting paid from their Claude subscription.
  The script, the SDK devDependency, and the API-key secret all go with it.
- *A hand-rolled Claude CLI call in a workflow step, with the same token.* It
  would also use the subscription, but the action already installs the CLI,
  passes the token, and returns structured output, so the job would
  reimplement those. Rejected for now; revisit if the action's inputs stop
  fitting.
- *LLM at announce time, or in the app.* Text nobody read goes to every user,
  differs from run to run, and sits on the request path or in the announcement
  path. Still rejected.
- *LLM drafts committed straight to `main`.* No review step at all. Still
  rejected; the draft is only ever a change in a PR that a person merges.
- *Hand-written only* (this change's previous decision). Kept as a path: a
  `docs(content)` change merged to `main` first is honored by step 3 of the
  drafting job. It stops being the default because it needs someone to write
  copy before every feature release merges, and the step most likely to be
  skipped is the one that needs the most judgment to start from a blank page.
  A draft turns that into reviewing text that already exists.
- *Why generated-plus-reviewed won.* The model does the translation from
  developer wording to plain sentences, which is the part that costs effort
  each release. A person still reads and merges every word, in the review
  step that already exists. The failure mode is "no note", never "bad note",
  because the validator and the merge gate sit between the model and users,
  and nothing new runs on a user's request.
- *Map conventional-commit types and subjects.* The subjects are developer
  wording (see Context), scopes are code areas, and one feature often spans
  several commits. Types are still used to choose which lines the model sees
  (Features and Bug Fixes only).
- *Edit the release PR body or `CHANGELOG.md` section.* release-please
  rewrites its branch and PR body on every push to `main`, so hand edits are
  lost; the text would also live in GitHub, not in reviewed content.
- *Notes written in each feature PR* (a changesets-style "unreleased" list).
  Best context, but release-please has no step to assign those entries to a
  version and clear them afterwards; stamping with `extra-files`
  (`x-release-please-version`) leaves last release's entries in place to be
  re-announced unless someone clears them by hand. Revisit if the
  maintainer-written flow proves too easy to forget.
- *Read the GitHub release body at announce time.* Puts copy outside the
  repo and lets whoever holds the secret broadcast any text.

### 3. Data model

**`releases`** (new):

| column | type | notes |
| --- | --- | --- |
| `id` | serial PK | |
| `version` | text, not null, unique | idempotency key for the whole announcement |
| `announced_at` | timestamp, not null | when the in-app fan-out ran; audience cut-off |
| `email_cursor` | int, not null, default 0 | highest user id already handled for email |
| `emails_done_at` | timestamp | null while emails remain |

No copy is stored. The headline and items are read from `releaseNotes` by
version, like every other notification reads names live.

**`notifications`** (changed):

- `event_id` drops `NOT NULL`;
- new `release_id` int → `releases`, `on delete cascade`;
- `release` added to `NOTIFICATION_TYPES`;
- `notifications_reference_check` replaced: the existing claim and payment
  clauses, plus `(type = 'release') = (release_id IS NOT NULL)` and
  `(type = 'release' OR event_id IS NOT NULL)`;
- new partial unique index `notifications_user_release_unique` on
  `(user_id, release_id) WHERE release_id IS NOT NULL`.

**Preferences:** `releases` added to `NOTIFICATION_CATEGORIES`, `release` →
`releases` in `categoryOf`. `DEFAULT_PREFERENCES` becomes per category:
`releases` is `{ inApp: true, email: false }`, the rest stay both on. A
missing row still means the defaults, so no backfill. The SQL in the fan-out
uses the same constants (`coalesce(p.in_app, <default>)`), never a second
copy of the defaults.

**Alternatives considered:**

- *A broadcast row plus per-user read state* (no fan-out). Saves one row per
  user per release, but every notification read query forks into two
  shapes, the bell count needs a second source, and turning in-app off would
  hide releases already received, which the notifications spec forbids
  ("Changing a setting SHALL NOT change notifications that already exist").
  At Tab's size, one `INSERT … SELECT` per release is cheap.
- *A separate `release_notifications` table.* Same fork of every read path.
- *Store the headline in `releases`.* Copy in the database; a typo fix in
  content wouldn't reach the bell.
- *Email ledger per user* instead of a cursor. A row per user per release
  just to remember "emailed"; the cursor plus Resend idempotency keys give
  the same guarantee.

### 4. `announceRelease(version)` in `src/lib/release-announcements.ts`

1. The route looks up `releaseNotes[version]`. No entry or `null` →
   `{ status: "nothing_to_announce" }` without calling the lib, and no row is
   written, so the version can still be announced if a later build of the
   same version gains notes.
2. In one transaction:
   `INSERT INTO releases (version, announced_at) … ON CONFLICT (version) DO NOTHING RETURNING id`.
   When it inserted, also:
   `INSERT INTO notifications (user_id, type, release_id, created_at) SELECT u.id, 'release', $id, $now FROM users u LEFT JOIN notification_preferences p ON p.user_id = u.id AND p.category = 'releases' WHERE coalesce(p.in_app, true) ON CONFLICT DO NOTHING`.
   Both or neither, so a crash can't leave a release recorded without its
   notifications.
3. Emails, resumable. In a transaction, `SELECT … FROM releases WHERE version
   = $v FOR UPDATE NOWAIT` (lock held → `{ status: "busy" }`, which the
   workflow treats like `in_progress` after a short sleep). If
   `emails_done_at` is set → `done`. Otherwise, up to 5 rounds:
   - next 100 users with `id > email_cursor`, `created_at <= announced_at`,
     and an explicit `notification_preferences` row for `releases` with
     `email = true` (the default is off), ordered by id;
   - none → set `emails_done_at`, return `done`;
   - `resend.batch.send(messages, { idempotencyKey: "release-<version>-<cursor>" })`
     through a new `sendEmailBatch` in `src/lib/email.ts` (console output in
     dev, like `sendEmail`);
   - advance `email_cursor` to the batch's last id.

   Then commit and return `in_progress`. A crash between the send and the
   cursor update re-sends the same batch with the same key, which Resend
   drops within its 24-hour idempotency window. A rejected batch is logged
   (count and version only, never addresses) and returned as an error, so
   the workflow run fails visibly and can be re-run.
4. Nobody is the actor (`actor_user_id` null); no self-notification rule
   applies.

**Copy placement.** Domain code stays copy-free: the route imports
`releaseNotes` and `releaseEmail`, and calls
`announceRelease(version, { email })` with the finished subject, text, and
HTML (the same for every recipient). The lib adds only the `to` address and
never imports `src/content/`.

**Batches and timeouts.** 5 × 100 emails per call keeps each invocation to a
few seconds within Resend's default rate limit; the workflow loops. At
100,000 opted-in accounts that is 200 calls, all from the Action, none on a
user's request.

### 5. Reading and rendering

- **Queries:** `getNotifications`, `getNotificationSummary`, and
  `openNotification` switch `innerJoin(events)` to `leftJoin`, and left join
  `releases`. `NotificationView.tab` becomes `… | null`, and a new
  `release?: { version, announcedAt }`. `waitingSql` is unchanged (only
  claim requests wait).
- **Line:** `notifications.lines.release` = "What's new in Tab: {headline}".
  `notificationLine` looks the headline up in `releaseNotes`, falling back to
  `notifications.releaseFallback` ("Tab has been updated") if the entry was
  later removed. No version number is shown.
- **Item:** a release item has no tab line; it shows the date on the page
  variant like the others. Unread dot and hidden text as today.
- **Opening:** `notificationPath` gets a `release` case,
  `/whats-new#release-<version with dots as dashes>`.
- **Bell count:** unread releases count like any unread notification.
- **`/whats-new`** (`src/app/(app)/whats-new/page.tsx`, public, no session):
  `getAnnouncedReleases()` (version and `announced_at`, newest first, 50),
  joined in the component with `releaseNotes`; entries without notes are
  skipped. Each release is a section with the anchor id, the date
  (`formatTimestampDay(announcedAt, SERVER_TIME_ZONE)`), the headline as a
  heading, and the items as a list. `metadata = meta.whatsNew`. Components
  in a new `src/components/releases/` folder (`release-list.tsx`).

### 6. Email

`releaseEmail(note, { whatsNewUrl, settingsUrl })` in
`src/content/en/email.ts`:

- subject: "What's new in Tab: {headline}";
- text: the headline, the items as "- " lines, the What's new URL, and the
  settings line and URL;
- html: `renderEmailHtml` with heading = headline, a short body ("Here's what
  changed in Tab."), a new optional `list` field rendered as an escaped
  `<ul>`, button "See what's new" to `/whats-new#…`, notes for the button's
  fallback URL and "Change which emails you get" →
  `/account#notifications`.

It names no person, no tab, and no amount. The existing
`notificationEmail` is unchanged and only used for tab events.

### 7. Settings

The notifications card gets a fifth row from `NOTIFICATION_CATEGORIES`:
"Tab updates", hint "New features and improvements in Tab." The card already
iterates the categories, and `resolvePreferences` fills the new defaults, so
"By email" is unchecked for everyone who hasn't chosen.
`updateNotificationPreferences` already accepts every known category.

### 8. Access

A fourth tier joins the three in `AGENTS.md`: **machine calls.** A route
under `src/app/api/` that a person never reaches through the UI, authorized
only by a secret held in GitHub Actions and Vercel's Production environment,
refusing previews, taking no user ids, no copy, and no audience, and whose
effect is idempotent. `RELEASE_ANNOUNCE_SECRET` is never logged, never
exposed to the client (no `NEXT_PUBLIC_`), and is not set in the Preview or
Development environments. Rotating it is changing both places.

What leaves Tab: the Action learns only status words and counts. Resend gets
the opted-in recipients' addresses and the release copy, the same company
and kind of data the privacy page already lists. No user data goes to
GitHub.

Reading notifications stays scoped to the session user; `/whats-new` shows
only content that's public anyway.

## Risks / Trade-offs

- **Subscription terms and shared CI.** Subscription usage is governed by
  Anthropic's consumer and usage terms and by rate limits. A shared project's
  CI may fall outside what a personal subscription token is for. This is the
  first open question. Default: the maintainer confirms the terms before the
  first run, and before the secret is added.
- **Rate limits on a busy day.** The job now counts against the subscription's
  limits, so a busy release day can be throttled. A throttled or failed run
  fails soft: the job takes the no-note path (one comment, no entry, exit 0),
  and re-running `draft-notes` later tries again.
- **The draft is missing or rejected.** The release ships without an
  announcement and one comment says so. A late entry can be merged with the
  next release, but it is then announced under the next version, not
  dispatched for the old one (the deployed version must match). Acceptable:
  the next release's notes can include it.
- **A draft is accepted that a person would word differently.** The merge
  gate is the defence: the reviewer reads the entry in the diff. Edits made
  on the release branch are lost on the next push to `main`, so a reviewer
  who wants wording to stick merges a `docs(content)` change first. A
  reviewer who misses a bad line ships it; the bell and `/whats-new` can be
  corrected afterwards, but emails already sent stay sent.
- **The model's output changes across runs** (the action exposes no
  temperature setting). The hash cache keeps one draft per changelog input, so a docs-only
  commit to `main` doesn't reword it; a new feature does, and the comment and
  diff show the new text.
- **Prompt injection through commit or PR titles.** Covered by the validator
  (only validated text is committed), the fixed instructions, the denied
  tools, and the merge gate. The worst case is a wrong sentence in a diff a
  person reads, not an action taken.
- **The action run fails, or the subscription is out of usage.** One retry,
  then the no-note comment. The release still ships; nothing is announced until
  an entry exists.
- **CI may or may not run on the drafting commit** (see Context). The job runs
  its own gates before pushing, and the merge is gated either way.
- **The pending version changes after notes were written** (a `feat` lands
  after notes for 0.15.1 were merged, making it 0.16.0). The entry is
  orphaned and the drafting job drafts 0.16.0 on its release PR; rename the key.
- **Vercel takes longer than 20 minutes,** or the `live` build fails. The job
  fails; re-run or dispatch once production is on the version. A failed
  build is never announced.
- **Instant rollback** to an older deployment. Version mismatch, so nothing
  is announced; anything already announced stays.
- **Many accounts.** The in-app fan-out is one statement; at very large sizes,
  move it to batches like the email. Notifications grow by one row per
  account per announced release; pruning is a later change.
- **Email deliverability and law.** Product update email to everyone could
  read as bulk or commercial mail (Gmail/Yahoo bulk-sender rules, CASL).
  Opt-in by default limits both; a `List-Unsubscribe` header is the next
  step if volume grows.
- **The secret leaks.** Worst case, someone triggers the announcement of the
  already-deployed, already-reviewed release a little early or again, which
  is a no-op. They can't choose text or recipients.
- **A note says something untrue** after a revert. Fix the content; the bell
  and `/whats-new` read it live; emails already sent stay.

## Migration Plan

1. Schema change and `pnpm db:generate` in one commit. The migration only
   adds a table, a nullable column, an index, and relaxes a `NOT NULL` and
   the check, so it's safe before the code that uses it, and safe on the
   Preview database.
2. Add `RELEASE_ANNOUNCE_SECRET` to Vercel Production and GitHub Actions
   secrets, and `PRODUCTION_URL` as a repository variable, before the first
   release that should announce. Without them, the endpoint returns 404 and
   the `announce` job is skipped (it checks the variable and secret first).
   After the maintainer confirms the subscription terms (open question 1), run
   `claude setup-token` and store the result as the `CLAUDE_CODE_OAUTH_TOKEN`
   GitHub Actions secret before the drafting job is merged. Without it the
   action step fails, the job posts the no-note comment on each release PR,
   and nothing else breaks.
3. The first release with an entry in `releaseNotes` is the first
   announcement; earlier releases are never announced.
4. Rollback: revert the code. Rows with `type = 'release'` would then fail
   the old `innerJoin` reads, so delete them first
   (`DELETE FROM notifications WHERE type = 'release'`), or keep the reads'
   left joins.

## Open Questions

1. **Subscription terms and shared CI (first, blocks the first run).** Anthropic's
   consumer and usage terms and rate limits govern subscription usage, and a
   shared project's CI may fall outside what a personal subscription token is
   for. Proposed: the maintainer confirms the terms before the first run and
   before `CLAUDE_CODE_OAUTH_TOKEN` is added. Alternatives: keep API billing with
   `anthropic_api_key` (rejected here by request); or stop automatic drafting
   and write entries by hand.
2. **Release email default.** Proposed: off (opt-in), unlike the other four
   categories. Alternative: on, like the rest.
3. **Fix-only releases.** Proposed: the job drafts from Features and Bug Fixes
   alike, and the model returns `null` when a person wouldn't notice. The
   reviewer can override either way in the PR. Alternative: draft only when
   Features exist.
4. **Require an approving review on the release PR.** Proposed: no change to
   the ruleset in this change; the maintainer's merge is the gate, as today.
   Alternative: add a `pull_request` ruleset rule requiring one approval,
   which matters once there is more than one maintainer. Needs the owner's
   call because it changes every PR's merge rules.
5. **Edits on the release branch.** Proposed: a reviewer's edit survives only
   until the next push to `main`; to make wording final, merge a
   `docs(content)` change first (the job then skips). Alternative: have the job
   keep a human-edited entry across pushes by recording the edited text, which
   needs a way to detect edits and is not built.
6. **CI on the drafting commit.** Proposed: rely on the job's own gates plus
   the required checks, whichever way GitHub behaves. Verify on the first run
   whether CI runs on the `docs(content)` commit. Alternative if it doesn't and
   the merge waits: a GitHub App token for the drafting job's push (a
   separate change with its own credential), not a PAT.
7. **Release PR label.** Proposed: find the release PR by the
   `autorelease: pending` label. Verify on the first run; if the label differs,
   use the head-branch prefix alone.
8. **Model.** Proposed: no model pinned, so the action uses the subscription's
   default. Alternative: pin one with `--model` in `claude_args` if drafts drift.
9. **Tool-denial names.** Proposed: the names in the action contract. `Bash` and
   `Write` as bare `--disallowedTools` names are not in the action's docs. Verify
   on the first run that the action accepts them and that the run cannot edit
   files or run commands. Alternative if it doesn't: the names the action reports
   in its log. Do not fall back to a wider allowlist.
10. **Secret scope.** Proposed: a repository secret read only by the action step
   in `draft-notes`. Alternative: a GitHub environment (`release-notes`) with the
   secret and protection rules, which adds a gate that could stall automation.
11. **Footer link.** Proposed: leave the footer's release tag pointing at the
   GitHub release. Alternative: point it at `/whats-new`.
12. **Audience.** Proposed: every account that existed at announcement time;
   later accounts see releases only on `/whats-new`.
13. **The action's own GitHub token.** The contract passes no `github_token`,
   and the job grants no `id-token: write`. To confirm on the first run whether
   the action needs either in prompt-only use. If it does, the run fails, the
   job posts the no-note comment, and the fix is a separate, reviewed change
   (prefer the narrowest token the action accepts).
