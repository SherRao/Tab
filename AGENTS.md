# Tab — agent guide

Tab is a shared expense tracker ("split expenses, not friendships"): events are
created via a link with a token (`/e/[token]`), participants add itemized
receipts, and the ledger nets everything out to the fewest transfers.

## Commands

The package manager is **pnpm** (`pnpm-lock.yaml`; CI installs with
`pnpm install --frozen-lockfile`). Don't create a `package-lock.json`. CI runs
on **Node 22**.

- `pnpm dev` — starts PostgreSQL in Docker, applies migrations, runs the dev
  server (port 3000). `scripts/dev.sh` launches Docker Desktop with
  `open -a Docker` (macOS only); elsewhere, start Docker yourself or run
  `docker compose up -d --wait`, then `pnpm db:migrate` and `pnpm dev:next`.
- `pnpm dev:next` — the Next.js dev server alone (database already running)
- `pnpm build` / `pnpm start` — production build and serve. `build` is also
  the CI type check.
- `pnpm test` — vitest (all tests)
- `pnpm lint:ox` — oxlint (what CI runs)
- `pnpm lint:format` — oxfmt check on `src/` (what CI runs); fix with
  `npx oxfmt src/`
- `pnpm lint` — eslint with the Next.js rules (not run in CI; useful for
  React/Next-specific warnings)
- `pnpm db:generate` — regenerate drizzle migrations after schema changes
- `pnpm db:migrate` — apply migrations to PostgreSQL (`POSTGRES_URL`)

## Architecture

- `src/app/` — App Router pages: `/` (landing), `(app)/create`, `(app)/tabs`,
  `(app)/dashboard` (the signed-in viewer's own money across the tabs they're
  on; its filter and chart split live in the URL),
  `(app)/e/[token]` (event dashboard: your move, receipts, and the
  balances, settle-up, and groups tabs, picked by `?view=`),
  `/e/[token]/expenses/new` and `/[id]/edit` (expense editor),
  `/e/[token]/settings` (owner-only tab settings: name, date, currency,
  simplified payments, regenerate link, settle or reopen, owner handover,
  delete), `(app)/account` (signed-in user's own account: display name,
  username, picture, default currency, notification settings, payment handles,
  connecting and disconnecting Google, sign out other sessions, and delete the
  account (`account-deletion`; the dialog on the Your data card is the only
  control that deletes one); email change and export are rendered
  disabled until built), `(app)/notifications` (the signed-in
  user's 50 newest notifications; the header's bell shows the 5 newest).
  Auth:
  `/signin`, `/auth/verify` (magic-link route handler),
  `/auth/oauth/google/callback` (where Google sends people back), `/auth/signup`
  (a new account picks a username, display name, picture, and optionally a
  payment handle on one form shown in three steps, and the account is created
  with them on the last).
  `/privacy` (public,
  signed-out readable; what Tab stores and which companies handle it: update
  it when data, cookies, or outside services change). `(app)/whats-new`
  (public: announced releases, newest first, each at a `#release-<version>`
  anchor). `api/accounts/search` backs the add-people search
  (an empty `q` returns suggestions: people the caller shares tabs with).
  `api/e/[token]/version` answers a hash of the tab, which an open event page
  polls to notice changes. `api/avatars/[key]` serves an uploaded profile
  picture.
  `api/releases/announce` is the release workflow's machine call,
  `api/tabs/auto-settle` is the daily Vercel cron's (`crons` in
  `vercel.json`), and `api/admin/v1/manifest` and
  `api/admin/v1/reports/[key]` are the SherRao Admin panel's (see the access
  tiers).
- Admin API: the shared contract (types, `sign`, `verify`) is the npm package
  `@sherrao/admin-contract`, owned and published by SherRao/admin.
  `src/lib/admin-contract.ts` re-exports it; import it from there. To change
  the contract, change it in SherRao/admin, then update the exact version here.
  `src/lib/admin-api.ts` — `signed(handler)` (404 with no
  `ADMIN_API_SECRETS`, 403 on a preview, bare 401 on a bad signature), `json`
  (`Cache-Control: no-store`), and `refuse` (the contract's `Rejection`, which
  the panel needs on every answer but a 401).
  `src/lib/admin-reports.ts` — `adminManifest`, `overviewReport`,
  `accountsReport`, `tabsReport`, and `parsePaging`, pure builders over
  `getAdminOverviewCounts` / `getAdminAccountsPage` / `getAdminTabsPage` (in
  `queries.ts`) and `monthlyScanUsage` (in `scan-limits.ts`). Tab declares
  three reports (`overview`, `accounts`, `tabs`) and nothing to edit. No platform-wide money totals:
  each tab's total is in its own currency.
- `src/lib/ledger.ts` — core money math: `computeNetBalances`,
  `simplifyDebts`. All amounts are integers in the tab currency's minor unit
  (named **cents** in code); never use floats. Rounding is tab-wide:
  `computeConsumption` splits every receipt in one pass, in the order they
  were entered (by id, never by purchase date), and each spare cent goes to
  whoever is furthest behind their exact share so far, ties by participant
  order. Never split one receipt on its own: read its shares from the result's
  `splits`, and pass that result to `computeNetBalances`, `directTransfers`,
  and `computeParticipantBreakdown` when a page needs more than one of them.
  An itemized receipt's leftover (total minus items, tax, and tip) follows its
  total-level shares when it has any ("Everything else"): it's allocated after
  the lines and before tax and tip, counts toward the subtotals they follow,
  and is reported as `everythingElseShareCents`. Without those rows, or when
  the leftover is negative (a discount), it's shared in proportion, last. The
  allocation order decides who gets a spare cent, so don't change it.
  `src/lib/ledger-input.ts` maps stored expenses and groups to ledger input
  (`toLedgerExpenses`, `groupMemberLookupFor`, `tabTransfers`, the suggested
  transfers in the tab's settle mode); the event page and
  `src/lib/tab-summary.ts` (a tab's total and the viewer's net for `/tabs`)
  both go through it so their numbers match, and so does
  `src/lib/dashboard.ts` — `buildDashboard`, the viewer's figures for
  `/dashboard`: it rounds each whole tab first and only then filters, and
  returns no account id, participant id, or email.
  `src/lib/dashboard-filter.ts` — `parseDashboardView` and `dashboardPath`,
  that page's URL to one filter (all tabs, the last 5 or 10, or a date range)
  and back.
- `src/lib/currency.ts` — the curated `CURRENCIES` (ISO codes; labels live in
  `content/en/common.ts`), `DEFAULT_CURRENCY` (CAD), `currencyDecimals` (from
  `Intl`), and `canChangeCurrency` (a tab with expenses or payments can only
  move to a currency with the same decimals; amounts are never rewritten).
- `src/lib/queries.ts` — read queries (the expense, group, and payment
  loaders have batched `…ForEvents` forms keyed by event id; expenses come
  back by purchase date and time, with undated ones placed by entry time, and
  every consumer shares that order;
  `getTabSummaries` feeds the `/tabs` list and `getDashboardTabs` the
  dashboard; `getTabSnapshot` loads everything
  the event page shows from the tab, claims and payment handles included; data
  newly shown on that page belongs in it, or open pages won't notice it
  changing); `src/lib/actions.ts` — server actions
  (event create/delete, participants, expenses, claims, groups, payments, and
  `setDraftAction`, which moves a tab in and out of draft,
  `setSettledAction`, which settles and reopens one, and
  `regenerateShareLinkAction`, which replaces its share link).
  `src/lib/auth-actions.ts` — sign-in request, Google sign-in start, sign-up
  completion (a rejected field comes back as `useActionState` state with every
  value entered, never in the URL; those values hold a payment handle, so don't
  log them, which is why `next.config.ts` turns off `logging.serverFunctions`),
  sign-out.
  `src/lib/account.ts` — `updateProfile`, `updateDefaultCurrency`,
  `updateNotificationPreferences`, `savePaymentHandle`, `removePaymentHandle`,
  `disconnectGoogle`, `signOutOtherSessions`;
  `src/lib/account-actions.ts` — their server actions, including
  `updateNotificationPreferencesAction` (errors travel as
  `/account?error=<code>`). `src/lib/account-rules.ts` — the username and
  display-name rules shared by signup and the account page.
  `src/lib/signup-steps.ts` (client-safe) — `stepOfError`, the signup step a
  rejection opens.
  `src/lib/payment-handle-rules.ts` (client-safe) — `PAYMENT_SERVICES`,
  `parsePaymentHandle` (each service's format), and `containsCardNumber`. A
  new service goes in that list, with labels in `content/en`, and needs no
  migration.
- `src/lib/auth.ts` — magic-link tokens (hashed, 15-minute TTL, rate-limited
  per email), sessions (`tab_session` cookie, 30-day sliding), and
  `getSessionUser` / `requireSession`. `src/proxy.ts` renews the session cookie
  on page loads (pages can't set cookies while rendering); it does no access
  checks. `src/lib/session-cookie.ts` holds the cookie's name and options.
  `src/lib/sign-in-path.ts` (client-safe) — `signInPath`, the link to
  `/signin` that returns to a page afterwards, and `withNext`; don't write
  `/signin?next=` by hand.
  `src/lib/email.ts` sends via Resend.
- Settling: `src/lib/settle.ts` — `settleEvent`, the one update that settles a
  tab, for `setSettledAction` and the daily run. `src/lib/tab-activity.ts` —
  `touchEvent`, which restarts a tab's auto-settle clock.
  `src/lib/auto-settle-rules.ts` (client-safe) — `autoSettleStep` and the day
  counts; `src/lib/auto-settle.ts` — `runAutoSettle`, which applies it to every
  open tab and sends the owner's `tab_settling` warning. `getTabStanding` (in
  `queries.ts`) says whether a tab has receipts and unpaid balances.
- Notifications: `src/lib/notifications.ts` — `notify(drafts)`, which the
  actions in `actions.ts` call after their write succeeds (an account invited
  to a tab, a claim requested or decided, a payment recorded, a draft marked
  ready). It writes a `notifications` row and sends `notificationEmail` as the
  recipient's settings allow, never to the actor, and logs a failure without
  failing the action. Also `paymentRecipients`, `notificationPath` (where opening one
  lands), `markClaimNotificationsRead`, `tabReadyRecipients`,
  `markTabReadyNotificationsRead`, `openNotification`, and
  `markAllNotificationsRead`, plus `releaseAnchor` / `whatsNewPath` (a
  release on `/whats-new`). `src/lib/notification-prefs.ts` — the
  type-to-category map (`categoryOf`), `DEFAULT_PREFERENCES` (both channels
  on, except Tab updates by email, which is off), and `resolvePreferences` (a
  missing row means the category's defaults). `src/lib/notification-actions.ts` —
  `openNotificationAction` and `markAllNotificationsReadAction`. The reads
  (`getNotificationSummary`, `getNotifications`, `getNotificationContext`)
  are in `queries.ts` and build a `NotificationView` from live joins, so
  names, tab names, and amounts are never stored. A release notification has
  no tab (`tab: null`) and reads its headline live from `releaseNotes`.
- Releases: `src/lib/release-announcements.ts` — `announceRelease(version,
  { email })`, which records a release once and gives every account with
  Tab updates in the app on a `release` notification in the same
  transaction, then emails opted-in accounts in batches of 100 (cursor plus a
  Resend idempotency key per batch, under a row lock). `src/lib/release-note-rules.ts`
  — the `ReleaseNote` type, `validateReleaseNote` (the plain-language rules,
  as fixed reason phrases), and `releaseKeys`; the content test and the
  drafting workflow both run it. `src/lib/release-note-draft.ts` —
  `parseChangelogSection`, `insertReleaseNote`, and `draftInputHash`, the
  drafting workflow's pure steps. `scripts/release-notes/apply.ts` (steps in
  `scripts/release-notes/steps.ts`) runs the workflow's deterministic steps
  (`authorize`, `input`, `check`, `prepare`, `verify`, `write`, `comment`,
  `status`) and calls no model;
  `.github/release-notes/system-prompt.md` holds the model's fixed
  instructions. `getAnnouncedReleases` (in `queries.ts`) feeds `/whats-new`.
  `src/lib/email-html.ts` — `renderEmailHtml`, the inline-styled receipt layout
  every email's HTML version uses (with an optional `list`); it escapes all
  the copy it is given. Each email in `content/en/email.ts` (`signInEmail`,
  `invitationEmail`, `notificationEmail`, `releaseEmail`) returns both `text`
  and `html`. `sendEmailBatch` in `src/lib/email.ts` sends up to 100 in one
  Resend call with an idempotency key.
- `src/lib/google-oauth.ts` — Google's side of "Continue with Google":
  `googleEnabled` (both `GOOGLE_CLIENT_*` variables set), the `tab_oauth`
  cookie (state, PKCE verifier, intent), and ID token checks. It's the only
  file that imports `openid-client`; keep it that way.
  `src/lib/oauth.ts` — `resolveGoogleSignIn`, every rule for which Tab account
  a Google account signs in to or joins. Google is optional for every
  account; the magic link always works.
- `src/lib/participants.ts` — participant states (`linked` / `invited` /
  `guest`), adding people, account search (`searchAccounts`) and suggestions
  (`suggestAccounts`, the people the viewer shares tabs with; neither ever
  returns an email), linking an account to a participant, and
  `isInvitationFor` / `invitationFor`, the one rule for whose invitation a
  participant is, in code and in SQL.
  `src/lib/people-match.ts` — how search reads what was typed and matches and
  ranks accounts: typo-tolerant for people who share a tab, while strangers
  match only by the strict SQL in `participants.ts`. `src/lib/ownership.ts` —
  `isTransferCandidate`, who may receive a tab (linked to an account, not the current owner). `src/lib/invite-claim.ts` — `acceptInvitation` and
  `declineInvitation`. An email invitation matches the account's email, so every
  account creation path must keep proving the email. A refused acceptance is
  shown on the event page (`?inviteError=`).
  `src/lib/warnings.ts` — unassigned-item warnings.
  `src/lib/viewer-transfers.ts` — `viewerTransfers`, the suggested transfers one
  participant pays or is paid, `payableRecipientIds`, whose payment handles
  a viewer may see, and `isViewerPaid`, whether to ask the viewer for one.
  `src/lib/tab-version.ts` — `tabVersion`, the hash of a `getTabSnapshot`
  that the event page and its version endpoint share. `src/lib/tab-watch.ts` —
  `watchTab`, the browser's polling: when to check, back off, pause, and
  refresh.
  `src/lib/event-view.ts` — `parseEventView`, the event page tab a `?view=`
  value names.
  `src/lib/split-value.ts` — `SplitValue`, the editor's one shape for who
  shares an amount and how (whole receipt, line, or Everything else), its
  edits, and `splitRows`, which turns it into share rows. An untouched split
  keeps its stored rows, so saving it changes nothing.
  `src/lib/expense-hydrate.ts` — `hydrateReceiptSplits`, stored shares back to
  split values. `src/lib/receipt-payload.ts` — `readReceipt`, the editor's
  form as the save payload, with every problem that blocks saving.
  `src/lib/receipt-preview.ts` — `previewReceipt`, each person's cents for the
  draft from the whole tab's pass, so they match the saved result.
  `src/lib/share-rules.ts` — which shares are valid at each level (editor and
  save actions). `src/lib/item-shares.ts` — `buildItemShares` and
  `unitShares`, turning a line's assignees and units into item-level shares.
  `src/lib/tab-people.ts` — `tabPeople`, a tab's participants with the name,
  color, and picture every page shows them with.
  `src/lib/use-scroll-progress.ts` — client scroll hook for
  `ui/reveal` and the landing ledger demo. `src/lib/clipboard.ts` — `copyText`, the Clipboard API
  with an `execCommand` fallback; resolves false when neither copied (used by
  `ui/copy-link-button`). `src/lib/event-dates.ts` — parses and formats an event's
  optional date or range (`YYYY-MM-DD` strings, formatted in UTC).
  `src/lib/event-description.ts` — `parseEventDescription`, the tab description's
  line-ending normalization and 500-character cap, shared by create and settings.
  `src/lib/event-metadata.ts` — `eventPageMetadata`, which builds
  `generateMetadata` for pages under `/e/[token]`: titles them by the tab's
  name and sets the link preview (never money or people's names).
  `src/lib/expense-dates.ts` — `parseOccurred` and `formatOccurred`, the one
  place that validates and formats a receipt's optional purchase date and time
  (the merchant's clock, no time zone; a time needs a date).
  `src/lib/timestamps.ts` — `formatTimestampDay`, the calendar day of a stored
  timestamp (`en-US`, explicit time zone); client components pair it with
  `src/lib/use-viewer-time-zone.ts`, which yields `SERVER_TIME_ZONE` during
  server render and hydration, then the browser's zone, so the markup matches.
  Never call `toLocale*` on a timestamp during a client component's render.
- Profile pictures: `src/lib/avatars.ts` — `resolveAvatar` turns an account's
  stored `users.avatar` (or no account) into a serializable `AvatarSource`
  (`initial`, `preset`, `upload`, or `identicon`); `src/lib/avatar-presets.ts` — the
  ordered preset slugs; `src/lib/identicon.ts` — the generated picture, pure
  and client-safe; its `IDENTICON_PALETTE` (sixteen evenly spaced colors,
  each with `fg`, `bg`, and `text`) is also every person's color on a tab.
  `src/lib/picture-color.ts` — `pictureHue`, a picture's main hue read from
  its pixels. `src/lib/avatar-preset-hues.ts` records each preset's hue; a
  test re-reads the files with `sharp`, so update it with a new preset.
  `src/lib/person-colors.ts` — `personColors`, each person's color on a tab
  from their picture's hue (`avatarHue` in `avatars.ts`), with neighbors
  held back until needed; the event page passes it down as `colorOf`.
  Preset files live in `public/avatars/<slug>.webp` with
  credits in `public/avatars/CREDITS.md`; a test keeps files and slugs in
  step, and `content/en/account.ts` labels each slug.
- Uploaded pictures: stored as `upload:<key>`, where the key is 32 random hex
  digits plus `-<hue>` when the picture has a main color; `isUploadKey` in
  `avatars.ts` is the one check of a key, and nothing else may reach storage.
  `src/lib/avatar-image.ts` — `processAvatar`, which judges a file by its
  content and turns it into a 256px WebP with no metadata; never store what the
  browser sent. `src/lib/avatar-storage.ts` — the private Vercel Blob store
  (`avatarStorageEnabled`: `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` set;
  uploading is hidden otherwise). It's the only file that imports
  `@vercel/blob`; keep it that way, and never log a key or a blob's address.
  `uploadAvatar` in `account.ts` saves an upload at once, apart from the
  profile form, which sends `KEEP_UPLOAD` to keep the stored one and never a
  key. Any write that replaces or removes `users.avatar` reads the old value
  under a row lock, and deletes its picture only after the write commits.
  Environments that share a database must share the store.
- `src/db/schema.ts` — drizzle schema, PostgreSQL via postgres.js:
  - accounts: `users` (`avatar` is null for the generated picture,
    `preset:<slug>`, or `upload:<key>`; `currency` is the default for new tabs), `sessions`, `auth_tokens` (purpose `signin`,
    `invite`, or `google_signup`, which only `/auth/signup` accepts),
    `user_identities` (a connected Google account, keyed by provider and the
    provider's account id, never by email; at most one per user and provider),
    `payment_handles` (how a user likes to be paid: at most one per user and
    `service`; `label` names the service when it's `other`),
    `receipt_scans` (who scanned a receipt and when, only to enforce the scan
    limits; nothing about the receipt);
  - notifications: `notifications` (one row per in-app notification: its
    recipient, `type`, tab, actor, and the claim, payment, or release it's
    about, by reference, so it goes with its tab, claim, payment, or release;
    `event_id` is null only for a `release`, and a partial unique index keeps
    one per user and release; `read_at`),
    `notification_preferences` (per user and category, `in_app` and `email`
    booleans; no row means the defaults: both on, except `releases` email),
    and `releases` (each announced version once: `announced_at`, the audience
    cut-off, and the email `email_cursor` / `emails_done_at`; no copy);
  - events: `events` (has an `ownerId`, optional `startsOn` / `endsOn`
    calendar dates, an optional plain-text `description` (500-character cap),
    a `simplifyDebts` setting, default on, a `draft` flag (no suggested
    transfers and no new payments; default off), a `settled` flag (locked, never
    on with `draft`), `lastActivityAt` / `settleWarnedAt` (the auto-settle clock), and a
    `currency` every amount on it is in),
    `participants` (optional `userId`, the account on the tab;
    `invitedUserId` or `email` with `invitedAt` is an invitation not accepted
    yet, and grants nothing), `participant_claims` (a signed-in user asks to be
    linked to an existing participant; the owner approves or denies),
    `groups` + `participantGroup` (named sets of participants);
  - money: `expenses` (`splitMode` `itemized` or `even`, which people never
    pick: the editor saves `itemized` once a receipt has items, and an `even`
    receipt's items are only listed; tax/tip/total in cents, and an optional purchase date `occurredOn` and time `occurredTime`,
    separate from `createdAt`), `line_items`, `payments`. Every split lives in
    `expense_shares`: weighted shares (`equal` / `percent` / `amount`) for a
    participant or group, at total level or per line item. Item-level rows
    are the only record of who had each line item, and per-unit rows also
    carry the assignee's `quantity`. Total-level rows split an `even`
    receipt's total, or an `itemized` one's leftover. Read `saveExpenseAction` and the ledger
    before changing it.
- Receipt scanning (`scanReceiptAction`): `src/lib/image-preprocess.ts` —
  shrinks the photo to a small JPEG in the browser, which also strips its
  metadata; `src/lib/azure-receipt.ts` — sends it to Azure Document
  Intelligence, waits for the result, and deletes it there
  (`receiptScanEnabled`: both `AZURE_DOCUMENT_INTELLIGENCE_*` variables set;
  scanning is hidden otherwise). It's the only file that calls Azure; keep it
  that way, and never log a photo, a result, or the key.
  `src/lib/receipt-draft.ts` — `toReceiptDraft`, the pure mapping from Azure's
  fields to a `ReceiptDraft` for the editor. `src/lib/scan-limits.ts` —
  `reserveScan` / `releaseScan`, the per-person and monthly caps
  (`RECEIPT_SCAN_*` variables).
- `src/components/` — UI lives here, not in route files; pages fetch data and
  compose. Folders:
  - `ui/` — shared primitives used across domains (`notice` (the one tinted
    message box: `error`, `warning`, `success`, or `neutral`), `error-note`
    (a `notice` in the error tone), `modal` (dialog over a dimmed page; closes
    on Escape or a backdrop click, and locks the page behind it from
    scrolling; `width="lg"` for pickers with a grid), `field`,
    `status-tag` ("Draft" on a tab that isn't ready to pay, "Settled" on a
    closed one),
    `section-heading`, `section-card` (paper surface for a dashboard section;
    an optional `id` lets a link scroll to it),
    `setting-row` (label, hint, and control row for settings pages, plus the
    `PLANNED` disabled look; pass `note={common.comingLater}` on a row that
    isn't built yet, or use its `SettingNote` tag outside a row), `avatar` (a person's picture at `sm`/`md`/`lg`, or `grid` in
    pickers; decorative unless given a `label`), `person-chip` (a name on that
    person's color for the tab), `picture-picker` (the chosen picture and a
    searchable dialog of the account's upload, the generated picture, and every
    preset, plus the upload control when given `onUpload`; its copy is
    `account.picture`), `payment-handle-fields` (service, service
    name, and handle inputs, for signup and the account page; its copy is
    `account.preferences.paymentHandles`),
    `back-link` (the link above a page's heading, back to its tab),
    `empty-state`, `money-input` (takes the tab's `currency`),
    `currency-select` (the one currency picker),
    `info-badge` (a small "i", or a control that can't be used right now, that
    explains itself on hover, keyboard focus, and tap; use it instead of
    `title` or a bare `disabled` when someone needs to know why),
    `chip-toggle-group` (toggle chips for people; also exports `CHIP_ACTION`,
    the dashed chip for actions like "New group" that sit beside them),
    `copy-button` (copies any text and says whether it worked),
    `copy-link-button` (the same for a page's link), `reveal`, `fill`, `release-tag`,
    `feedback-links` (both footers' "Report a bug" / "Request a feature" links,
    to the GitHub issue templates via `src/lib/feedback.ts`), `privacy-link`
    (both footers' link to `/privacy`),
    `submit-button` and `confirm-delete-button` (pending-aware form buttons),
    `smooth-scroll` (Lenis)). If a pattern repeats, it goes here.
  - `event/` — dashboard sections (`event-header`, `invite-card` (the viewer's
    own invitation, to accept or decline), `your-move` (the viewer's
    balance, the transfers they're part of, and a link to `/account` when
    they're owed money and have no payment handle), `event-tabs` (the card that
    switches between balances, settle-up, and groups), `person-name` (a picture
    and bold name),
    `payment-handles` (a recipient's handles with copy buttons, under each
    transfer the viewer pays), `balance-list`, `balance-breakdown`, `net-bar` (the diverging bar under
    each balance, scaled to the largest balance), `claim-button` (asks to claim
    a guest, after a confirmation dialog), `claim-requests`,
    `group-manager`,
    `payments-panel` (settle-up suggestions + record-payment
    entry point + payment history), `settle-mode-status`, `receipt-list`,
    `unassigned-warnings`, `tab-watcher` (refreshes the page when the tab
    changes elsewhere, then says so in a short note; it waits while a dialog
    marked `aria-modal="true"` is open), `draft-control` (the owner's
    draft/ready button in `your-move`)), plus the settings page's `event-settings-form`,
    `share-link-form` (the share link and its Regenerate control, after a
    confirmation), `settle-tab-form` (settle, after a confirmation, or reopen) and
    `transfer-owner-form` (the Owner handover, its own form outside the save
    form), and `delete-tab-button`. `event-date-fields` is the one date picker for
    an event's day or range, shared by `/create` and settings.
  - `payment/` — `payment-editor` (client component driving create/edit/delete
    against `createPaymentAction` etc.) and `mark-as-paid-button` (opens it
    filled in with one transfer). Who may write which payment is
    decided by `src/lib/payments-access.ts` (see the access tiers below); the
    event page computes the allowed senders and recipients on the server.
  - `expense/` — `expense-editor.tsx` (the shared new/edit expense form, client
    component: total first, items optional, no modes) plus `split-picker` (the
    one picker for the whole receipt, a line, and Everything else),
    `split-summary` (who shares it, collapsed), `item-line` (a line that opens
    to edit, or is tapped while claiming), `claim-tiles` (pick who is
    claiming), `share-summary` (each person's share, the total, and Save;
    beside the form, or a bar at the bottom of a phone),
    `receipt-problem-text` (a problem from `readReceipt` as copy),
    `new-expense-flow` (wraps the editor with the scan step),
    `receipt-date-fields` (optional purchase date and time), `scan-receipt`,
    `draft-initial` (a scanned draft as the editor's starting form),
    `group-pill-row` and `group-create-modal` (pick or create groups while
    splitting).
  - `people/` — account-search and suggestion hooks, `search-chooser`, and the
    two add-people controls (create-event input, event-page control).
  - `account/` — the account page's cards: `profile-form` (name, username,
    picture), `sign-in-card`, `preferences-card`, `payment-handles-form` (saved
    handles and the add-or-replace form, inside `preferences-card`,
    `#payment-handles`),
    `notifications-card` (the
    in-app and email boxes per category, `#notifications`), `data-card`, and
    `saved-notice` (the page's success banner).
  - `notifications/` — `notification-bell` (the header's bell: a badge
    counting unread notifications and claims waiting on the viewer, and a
    panel with the 5 newest), `notification-list` (`variant` `menu` or
    `page`), `notification-item` (a form posting `openNotificationAction`),
    and `mark-all-read-button`. A release item has no tab line.
  - `releases/` — `release-list` (the `/whats-new` list: day, headline, and
    sentences per announced release with notes).
  - `dashboard/` — the `/dashboard` sections, all server components:
    `dashboard-content` (everything below the heading; an invalid range leaves
    only the net position), `net-position` (owed and owing, whatever the
    filter), `filter-controls` (the tab choices as links and the date range as
    a plain GET form), `monthly-spending` (the CSS bar chart, optionally split
    by tab), `tab-spending` (the viewer's share of each tab),
    `people-payments` and `payment-history` (the viewer's own payments), and
    `currency-groups` (one block per currency, for every section).
  - `tabs/` — `tab-list` (the `/tabs` rows: name, date, total, and the
    viewer's balance), `invitation-list` (the viewer's unanswered invitations,
    with no amounts).
  - `auth/` — `sign-in-form`, `sign-up-form` (client component: one form in three
    steps, username and display name, the `PicturePicker`, then an optional
    payment handle; every step stays mounted and is only hidden, and with
    JavaScript off a `<noscript>` style shows them all), `google-mark`. `marketing/` — landing blocks
    (`comparison-scroller` is the compare table's sideways scroll box: column
    snapping, a next-column arrow, and a one-time `swipe-nudge`).
    `layout/` — `app-frame` (renders the header, a page's `<main>` at its
    `width`, and the footer; every `(app)` page wraps its content in it),
    `site-header` (the one header on every page, landing and sign-in
    included, always at `CHROME_WIDTH` so it never shifts: the app mark and
    wordmark (linking to `/tabs` when signed in), a "How it works" link back to
    the landing page (in the picture menu on phones), a "New tab" button, the
    signed-in `NotificationBell`, and the signed-in picture menu headed by the
    account's name; the bell and the picture menu share
    `name="header-menu"`, so only one is open at a time), `site-footer` (live release tag via `src/lib/release.ts`,
    read from `package.json`).
  - `create-tab-form.tsx` sits at the root for historical reasons (the
    `/create` form, with a colocated test). Don't add more root-level files;
    new UI goes in a domain folder.
- `src/lib/format.ts` — the only money formatters, each taking the currency:
  `formatCents` (display, full symbol: `CA$1,234.50`), `toFixedMoney` /
  `toCents` (editor strings / parsing, decimal-exact), `currencySymbol`; and
  `toBasisPoints` for percentages (never parse percents with `toCents`).
  `src/lib/motion.ts` — `delayStyle` for rise-in animations.
- `src/content/` — all user-visible copy. `en/` holds one module per page
  (`landing`, `auth`, `create`, `tabs`, `dashboard`, `event`, `expense`, `payment`,
  `people`, `account`, `notifications`, `whats-new`, `privacy`) plus shared
  `common`, `releases` (each release's note, keyed by version; see "Release
  notes" under Commits and branches), and server-only `email`, `meta`
  (page titles: the root layout's `meta.titleTemplate` turns a page's
  `title` into "<title> | Tab"; give every new page one), and `admin` (the
  admin API's report labels). Inside a
  module, copy is nested by section in render order (`event.balances.claim`,
  `landing.comparison.rows`). `format.ts` has `fill` (`{placeholder}`
  templates), `plural`/`fillPlural` (`{ one, other }` records), and
  `fillParts`; `ui/fill.tsx` renders a template whose slots hold markup.
  There is no barrel or locale lookup; import sections directly.

## Conventions

- Money is always an integer in the tab currency's minor unit end-to-end
  (cents for CAD, whole yen for JPY); display formatting goes through
  `formatCents(cents, currency)` from `src/lib/format.ts`, editor string state
  through `toFixedMoney`/`toCents`. Pages pass `event.currency` down as a
  prop. Never write a currency symbol into copy; render it with
  `currencySymbol` / `formatCents`.
- Design system lives in `src/app/globals.css`: paper/ink tokens
  (`--background`, `--paper`, `--accent`, and `--debit` for what someone
  owes), the `--ease-out` curve every transition uses (also Tailwind's
  default timing), and utilities `receipt-card`,
  `receipt-edge`, `receipt-lined`, `label-mono`, `receipt-print`,
  `section-heading`, `leader-dots`, `paper-card`, `input-ink`, `btn-ink`,
  `btn-ghost`, `btn-sm` (add to either button for the compact size used inside
  rows), `passing-note` (fades in and out once over 5 seconds), `chip` (set
  `aria-pressed` for a selected toggle chip). Use these instead of
  one-off styles; Tailwind v4 `@theme inline` maps them to `bg-paper`,
  `text-accent`, etc.
- Nothing may move between pages. The scrollbar gutter is always reserved
  (`scrollbar-gutter` in `globals.css`; `ui/modal` gives it up and pads
  instead while open), and a page that doesn't want a header control hides it
  with `invisible` when removing it would move its neighbors.
- Chrome text is sentence case: no `uppercase` or wide `tracking-*` on labels,
  buttons, or headings, and nothing smaller than `text-xs`. Uppercase mono
  belongs only to printed receipt objects, via `receipt-print` (store name,
  date, `TOTAL`) and `stamp`. Controls and chips use `rounded-md`, paper cards
  10px; receipts stay square.
- Server components by default; `"use client"` only where state is needed.
- Copy is never hardcoded in components or routes. Add it to the page's
  `src/content/en/<page>.ts` module under the section that renders it, or to
  `common.ts` when two screens share the same label (cancel, save, sign in,
  generic failure). Interpolate with `fill`/`<Fill>` and pluralize with
  `{ one, other }` + `fillPlural`; never build sentences from fragments or
  `count === 1 ? … : …`. Glyphs (`→`, `✓`, `×`), punctuation separators, URLs,
  class names, and server-side assertion messages in `src/lib/actions.ts` are
  not copy. Event-page errors travel in URLs as stable codes
  (`?addError=name_required`), mapped to `content/en/event.ts` text in
  `src/lib/event-errors.ts`; build those URLs with `eventErrorPath`.
- Next.js replaces a thrown server action's message in production, so never
  show `e.message`. A rejection a person can reach through the UI is returned
  as `{ ok: false, code }` (throw `ActionError` inside `toActionResult`;
  `src/lib/action-errors.ts` maps codes to copy). A message that needs a
  server-side value, such as the scan limit in force, gets it through the
  error's `values`. Tampered-payload assertions
  keep throwing, and the client shows a generic message after
  `unstable_rethrow(e)`, which lets redirects through.
- Keep copy out of `src/lib/`: domain code (ledger, warnings) returns data and
  components format it. Sample data (the landing ledger demo) is not copy and
  lives with its component.
- Import content by section (`import { event } from "@/content/en/event"`).
  `"use client"` modules must never import the server-only
  `@/content/en/email` / `@/content/en/meta` — enforced by
  `src/content/__tests__/client-imports.test.ts`.
- Access has four tiers. Match the tier of similar actions when adding a new
  one:
  - **Viewing** an event needs only the share token; anonymous viewers can
    see `/e/[token]`, and `GET /api/e/[token]/version` answers them only an
    opaque hash. Payment handles are the exception: only a signed-in
    viewer with a suggested transfer to someone gets that person's handles,
    never on a draft or a settled tab. The event page filters with
    `payableRecipientIds` before loading them, because props reach the browser; the snapshot's
    `paymentHandles` are everyone's, only for the hash, and never go to a prop.
    `GET /api/avatars/[key]` needs only the picture's unguessable key, since tabs
    show pictures to signed-out viewers. It answers the picture or an uncached
    404, and never a redirect or the storage address.
  - **Writes** (people, expenses, groups) need a session
    (`requireSession()`), the token, and `canEditEvent`
    (`src/lib/event-access.ts`): the owner, or an account linked to a
    participant. A pending claim or invitation doesn't count. Creating an
    event, asking to claim a guest, and answering an invitation
    (`acceptInviteAction`, `declineInviteAction`, only for the account or email
    invited) need only a session (plus the token, except to create).
    An account joins a tab only by creating it, accepting an invitation, or
    having its claim approved. Never set `participants.userId` for someone
    another person added, or on sign-in or a page view.
    `/create` redirects signed-out viewers to `/signin`.
  - **Restricted writes:** deleting an event, changing its settings
    (`updateEventSettingsAction`: name, date, currency, simplified payments),
    moving it in and out of draft (`setDraftAction`), settling and reopening it
    (`setSettledAction`), replacing its share link
    (`regenerateShareLinkAction`), handing the tab to another participant
    (`transferOwnershipAction` takes a participant id, never a user id), and approving or denying claims are
    owner-only (`events.ownerId`). Payment
    records (`createPaymentAction`, `updatePaymentAction`,
    `deletePaymentAction`) go through
    `src/lib/payments-access.ts`: the payer (the user linked to the "from"
    participant) can always record and edit their own. The recipient (the user
    linked to the "to" participant) can also record a payment they received,
    and the owner can record one from a participant with no linked account
    (guest or invited). A recorder can edit only the payments they recorded
    while those still fit one of those cases. A client-supplied "from" is
    always checked against these rules, never trusted. Don't widen
    payment access, or copy it to other endpoints, without a similar reason.
  - **Every write to a tab** also follows two rules. If it can move money
    (receipts, scans, payments, people, groups, currency), it refuses a settled
    tab, the owner's too, with the `tab_settled` code after its access check;
    `requireEditableEvent` does both. And it restarts the auto-settle clock:
    `touchEvent` in the write's transaction, or `lastActivityAt` in an update to
    the event row. `tab-settled.integration.test.ts` checks both per action, so
    add new ones there. Account deletion is the exception to the clock rule: it
    rewrites the tabs the account leaves without calling `touchEvent`, since it
    isn't activity on them, and it's allowed on a settled tab because it moves no
    money (`deleteAccount` in `src/lib/account.ts`).
  - **Account writes** (`updateProfileAction`, `uploadAvatarAction`,
    `updateDefaultCurrencyAction`,
    `updateNotificationPreferencesAction`, `savePaymentHandleAction`,
    `removePaymentHandleAction`, `connectGoogleAction`,
    `disconnectGoogleAction`, `signOutOtherSessionsAction`, `deleteAccountAction`)
    act only on the signed-in user's own row from `requireSession()`; they
    never take a user id from the form. `events.owner_id` is `ON DELETE RESTRICT`,
    so an account that still owns a tab can't be deleted: the owner check in
    `deleteAccount` returns `owns_tabs`, and the foreign key backs it up against
    a tab created mid-delete (`events_owner_id_users_id_fk`, code `23503`).
  - **Notifications** are read, opened, and marked read only for the
    session user (`openNotificationAction` and
    `markAllNotificationsReadAction` filter on `requireSession()`'s id, and
    an id that isn't theirs changes nothing). What a notification shows is
    limited to what its recipient can already see on the tab.
  - **Machine calls** are routes under `src/app/api/` a person never reaches
    through the UI (today `POST /api/releases/announce` and
    `GET /api/tabs/auto-settle`). They start with `refuseMachineCall`
    (`src/lib/machine-call.ts`), so they are authorized only by a shared secret sent as a bearer token and compared in constant
    time, refuse previews (`VERCEL_ENV === "preview"`), use no session, take
    no user ids, copy, or audience, and are idempotent. Responses carry only
    a status, the deployed version, and counts. `RELEASE_ANNOUNCE_SECRET`
    lives only in Vercel's Production environment and GitHub Actions secrets
    (never `NEXT_PUBLIC_`, Preview, or Development), with `PRODUCTION_URL` as
    a repository variable; rotating it means changing both places. Without
    the secret the route answers 404.
    The admin API (`GET /api/admin/v1/manifest` and
    `/api/admin/v1/reports/[key]`) is the one wider machine call: it is
    signed with an HMAC over method, path, query, timestamp, and body
    (`verify` in `@sherrao/admin-contract`: constant time, five-minute
    window), not a bearer token, so the SherRao Admin panel needs no Tab-specific code. It
    may answer tab names, owners' usernames, and share links, to the signed
    panel only, plus each account's display name, username, and email in the
    `accounts` report alone. It never answers participant names, invited
    people's emails, Google emails, payment handles, receipts, or balances.
    `/privacy` lists what it shows, so change both together.
    `ADMIN_API_SECRETS` (comma-separated, for rotation) lives only in Vercel
    Production and, as `PROJECT_TAB_SECRET`, in the Admin panel's
    Production; without it the routes answer 404, and a preview answers 403.
    `CRON_SECRET` lives only in Vercel Production. Vercel sends the value the
    deployment was built with, so redeploy after changing it.

## Adding code

Before writing anything new, look for what already exists. Most "new" needs
are covered by a primitive in `components/ui/`, a helper in `src/lib/format.ts`
or `src/content/format.ts`, or a utility class in `globals.css`.

- **Placement.** Routes in `src/app/` fetch data and compose components; they
  hold no markup worth reusing and no copy. UI goes in the domain folder under
  `src/components/` (`event/`, `expense/`, …), or `ui/` once a second domain
  needs it. Pure domain logic (no React, no copy) goes in `src/lib/`. Reads go
  in `queries.ts`, writes in `actions.ts` as server actions.
- **Naming.** Files are kebab-case (`balance-list.tsx`); one exported
  component per file, named after the file in PascalCase. Server actions end in
  `Action` (`createPaymentAction`).
- **Copy.** Every new user-visible string goes into `src/content/en/` per the
  conventions above, in the same change as the component that renders it.
- **Schema changes.** Edit `src/db/schema.ts`, run `pnpm db:generate`, and
  commit the generated SQL in `drizzle/` together with the schema change.
  Never hand-edit an applied migration; add a new one.
- **Dependencies.** Prefer what's already installed. A new runtime dependency
  needs a reason in the PR's Implementation Notes.
- **Scope.** Do what the task asks. Don't reformat, rename, or refactor
  unrelated code in the same change; open a separate `refactor:` change.
- **Keep this file current.** If you add a component folder, a `ui/`
  primitive, a `globals.css` utility, or a convention, update the relevant
  section here in the same PR.

## Testing

Tests live in `__tests__/` next to the code they cover (`src/lib/__tests__/`,
`src/content/__tests__/`). Unit tests are `*.test.ts`; tests that hit the
database are `*.integration.test.ts` and use `src/lib/__tests__/test-db.ts`.

- Integration tests **skip** when neither `POSTGRES_URL` nor `DATABASE_URL`
  is set, and CI doesn't set one, so CI does not run them. If you touch
  `actions.ts`, `queries.ts`, the schema, or money logic, run the suite locally
  against a database and say so in the PR's Testing Notes. With `pnpm dev`
  running (it starts Postgres and migrates), run
  `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`; vitest does
  not load `.env`. The test run doesn't use that database directly:
  `src/lib/__tests__/global-setup.ts` drops and recreates a sibling
  `<db>_test` database (here `tab_test`), migrates it once, and points every
  test file at it, so your dev data is untouched and each run starts empty.
  Test files run in parallel against that one database, so seed users with
  emails and usernames unique to the file, use the seeded row's real `id`
  rather than assuming `1`, and scope assertions to your own rows. A test whose
  writes reach every row (a release fan-out, the auto-settle run) can't be
  scoped that way, so it gets a database of its own from `useOwnDatabase` in
  `test-db.ts`.
- Anything that changes money math (`ledger.ts`, splitting, payments) needs a
  test that asserts exact cent amounts, including the rounding remainder.
- Before adding a test, check whether the module's own test file already covers
  that input; content tests shouldn't repeat rule tests from `src/lib/`.
- New pure logic in `src/lib/` gets unit tests. UI-only changes don't need
  tests, but describe how you checked them in the PR.

### Checking changes in the running app

- **Signing in locally:** with no `RESEND_API_KEY` set, `src/lib/email.ts`
  doesn't send anything. It prints each email to the dev server's console
  (`[email:dev] to=… subject=…`) with the magic link in the body. Request a
  link at `/signin`, copy it from the server log, and open it. A first sign-in
  goes on to `/auth/signup` to pick a username.
- **Getting an event:** there's no seed script. Sign in, create a tab at
  `/create`, and use the `/e/[token]` URL it redirects to. To test payments,
  your user has to be linked to a participant on that event (the creator is
  linked automatically).
- **Resetting the database:** stop `pnpm dev` and run
  `docker compose down -v` to drop the volume. The next `pnpm dev`
  re-migrates an empty database.

## Definition of done

Run these before every commit. They match the CI jobs, so a change that
passes here won't fail CI:

```sh
pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build
```

A change is done when:

- all four pass, and integration tests ran locally if the change needed them
  (see Testing);
- new copy is in `src/content/en/`, money is in cents, and styles use the
  design-system classes;
- the OpenSpec change (if there is one) has its tasks checked off and its
  specs still describe what shipped;
- this file is updated if the change added a folder, primitive, or
  convention.

## Commits and branches

- Branch from `main`. Never commit or push to `main` or `live` directly.
  `live` is production and only moves when a release PR is merged.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org),
  enforced by commitlint (`commitlint.config.mjs`) on **every commit** in a PR,
  not just the PR title:
  - format `type(scope): summary`, max 100 characters, imperative mood,
    lowercase summary;
  - types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
    `build`, `ci`, `chore`;
  - the scope is the area touched, matching history: `expenses`, `receipts`,
    `event`, `payments`, `auth`, `db`, `content`, `openspec`, `agents`,
    `deps`, ….
- The type drives the release: release-please bumps the patch for `fix`, the
  minor for `feat`, and the major for `feat!` or a `BREAKING CHANGE:` footer.
  Only use `feat`/`fix` for user-facing changes; tooling, docs, and refactors
  use the other types so they don't cut a release.
- Each commit should build and pass tests on its own. Keep unrelated changes
  in separate commits, and keep a schema change and its migration in the
  same commit.
- Don't hand-edit `CHANGELOG.md`, `.release-please-manifest.json`, or the
  `version` in `package.json`; release-please owns them.
- **Release notes.** `.github/workflows/draft-release-notes.yml` drafts each
  release's note onto the open release PR from its changelog's Features and
  Bug Fixes (with `anthropics/claude-code-action`, pinned to a commit),
  validates it, and keeps one comment on the PR. It never runs on its own: a
  maintainer comments exactly `/release-notes` on the release PR when ready to
  merge (its `authorize` job checks the text, the author's write access
  through the API, and that the PR is the release PR; `acknowledge` reacts
  with eyes), or runs `gh workflow run draft-release-notes.yml`. Until the
  release PR's branch has an entry for its version, its `Release note` commit
  status is pending, so a ruleset requiring that status blocks the merge.
  `.github/workflows/release-note-status.yml` (`pull_request`, reads
  files through the API and never checks out the PR) passes every other PR;
  `release.yml` resets the release PR's status after each release-please run,
  since release-please's pushes start no workflow; the draft's `publish` job
  passes it on the note commit, or fails it with how to retry. All three run
  `apply.ts status`. Before merging into `live`, `release.yml` runs
  `apply.ts gate` on the release commit, which fails the release unless the
  same rules pass there, so a bypassed ruleset can't ship a release without its
  note. A release with no Features or Bug Fixes passes without a
  draft. The `draft` job runs the model with a read-only `GITHUB_TOKEN`,
  passed as the action's `github_token` so it never fetches its GitHub App's
  token. No job checks out the release branch: `verify` (read-only) reads its
  `releases.ts` through the contents API, inserts the entry, and formats and
  tests it in a step with no token; `publish` runs no model and none of the
  branch's code, and is the only job that commits (a contents API `PUT` naming
  the blob it read, so a moved branch fails it), comments, or sets the status.
  `apply.ts` gives no GitHub token to child processes other than `gh` and
  `git`.
  A reviewer reads the entry in the PR's diff, and
  merging the PR publishes it; edits on the release branch are replaced the
  next time `main` changes (comment `/release-notes` again; an unchanged
  changelog reuses the stored draft). To make wording final first, merge a
  `docs(content)` change adding the entry to `releaseNotes` in
  `src/content/en/releases.ts`; the workflow then leaves it alone. A `null` entry,
  or none, means the release isn't announced. The rules are the ones
  `validateReleaseNote` enforces. After the `live` merge, the `announce` job
  calls `.github/workflows/announce-release.yml`, which can also be run by
  hand for a version; it waits up to 20 minutes while production answers
  409 (an older version) or 404 (no endpoint yet, or no
  `RELEASE_ANNOUNCE_SECRET` in Vercel Production). `CLAUDE_CODE_OAUTH_TOKEN`
  (created with `claude setup-token`) is a GitHub Actions secret read only by
  the action steps in `draft-release-notes.yml`; it is never in Vercel,
  `.env.example`, or any other workflow, and nothing that reads it runs on
  `pull_request` or `pull_request_target`.

## Preview deployments

Vercel deploys only `live` automatically (`vercel.json`). To preview a pull
request, the repository owner comments `/preview` on it
(`.github/workflows/preview.yml`). If the `PREVIEW_ALIAS` repository variable is
set, that fixed hostname moves to the new preview; Google sign-in works only
there, because Google redirects only to registered hostnames. Preview builds run `db:migrate`, so check
which database the Preview environment points at before previewing a schema
change.

## OpenSpec

Specs for shipped behavior live in `openspec/specs/<capability>/spec.md`.
In-flight work lives in `openspec/changes/<name>/` (proposal, design, specs
deltas, tasks). Use the `/opsx:*` commands (or the `openspec-*` skills).
The commands and skills are copied for each agent tool under `.claude/`,
`.opencode/`, and `.pi/`. They're generated by OpenSpec, so don't hand-edit one
copy.

Before applying an in-flight change, read its `tasks.md` and check it against
the current code. Some older changes predate the move to PostgreSQL and
mention SQLite, `data/app.db`, or scripts that no longer exist. If the plan no
longer matches the code, revise it with `/opsx:update` before writing code.

**Use OpenSpec** (`/opsx:propose`) when a change:

- adds a feature or changes user-visible behavior;
- touches the data model, money math, auth/access rules, or a public route;
- spans several areas, or you'd want to agree on the approach before coding.

**Skip it** for bug fixes that restore specified behavior, copy tweaks,
styling, dependency bumps, CI/tooling, docs, and refactors with no
behavior change. If a "fix" turns out to change specified behavior, update the
spec in the same PR.

Lifecycle:

1. `/opsx:explore` if requirements are fuzzy. `/opsx:propose` to create the
   change, and get it reviewed before implementing.
2. `/opsx:apply` to implement. Check off each task in `tasks.md` as it lands,
   in the same commit as the code. If the plan changes mid-way, revise it with
   `/opsx:update` instead of drifting from it.
3. After the implementation PR merges, `/opsx:archive` it (this syncs its
   delta specs into `openspec/specs/`). A change whose code has shipped should
   not stay in `openspec/changes/`. If a task can't be done by an agent (e.g.
   manual QA), say so in the PR and leave archiving to a human.
4. Reference the change in the PR's Implementation Notes.

## Pull requests

Always fill in the PR body from `.github/pull_request_template.md` — every
required section (Purpose, Expected Results, Additional Considerations /
Accessibility, Testing Notes, Console Noise, Security Impact, Privacy Impact).
Tick the not-applicable checkboxes rather than deleting the section. Pass the
completed template as the `--body` when running `gh pr create`. PR titles use
the same Conventional Commit format as commits.

The template mentions Playwright and axe checks, but Playwright isn't set up
in this repo yet. Don't claim Playwright coverage. List the manual checks you
did in Testing Notes instead.

**Visual changes need before and after pictures.** If a PR changes anything a
person can see (markup, styles, copy shown on screen, layout, or a state such
as a dialog or error), its description must include a before and an after
screenshot of each changed screen or state, in the description itself, not
only in a comment. Add them with the GitHub CLI's attach flag: `gh pr create`
or `gh pr edit` with `--attach <file>#<alt text>`, so the images are uploaded
and embedded inline. Don't link local paths, and don't
use a gist or a committed image file: gists reject binaries, and committed
images clutter the repo. Capture the "before" from the base branch (for
example, a detached worktree of `origin/main`) and the "after" from the PR
branch, with the same viewport and a synthetic account, never real names or
emails. If a screen can't be captured, say so in Testing Notes and name the
state that wasn't shown; don't leave the section empty.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
