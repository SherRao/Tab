# Design

## Context

See proposal.md for why. The current state this design builds on:

- **Header.** `src/components/layout/site-header.tsx` is an async server
  component on every page. It loads the viewer with `getSessionUser()`
  (`cache()`d per request). The picture menu is a `<details>` with no client
  JS: a name/handle block, My tabs, Account, a phone-only "How it works"
  link, and a sign-out `<form>` posting a server action. Its `<summary>` has
  `aria-label={common.nav.accountMenu}`. `<nav>` holds "How it works" (sm and
  up), "New tab", then the picture menu.
- **Places that write the events we notify on,** all in
  `src/lib/actions.ts`:
  - `createEventAction` creates the tab through `createEventRecord`
    (`queries.ts`), which returns the participant rows it made (`created`).
    An `account` entry produces a row with `userId` set. The creator's own
    row is added afterwards by a separate `addParticipantRow` call and isn't
    in `created`.
  - `addParticipantAction` adds one row through `addParticipantRow`. It
    calls `requireSession()` and already keeps `user`.
  - `requestClaimAction` runs a transaction that locks the user's row,
    looks for the user's pending claim on this tab, and inserts into
    `participant_claims` only when there is none. It returns the pending
    participant id; asking again for the same person is a harmless repeat,
    and a pending claim on a different person redirects with
    `claim_pending`. There's no swallowed insert error.
  - `decideClaimAction` (owner-only, checked with `getEventOwnerId` from
    `participants.ts`) approves inside a transaction that links the account
    and sets `status` and `decidedAt`, or denies with a plain update.
  - `createPaymentAction` is a wrapper: `toActionResult(() =>
    createPayment(token, input))`. `createPayment` calls
    `requirePaymentContext` (`user`, `detail`, `ctx` with `ctx.participants`
    carrying each `userId`), checks `payments-access.ts`, then inserts a
    payment with `recordedByUserId`.
  - `transferOwnershipAction` changes `events.ownerId`, so a claim can be
    pending on a tab whose owner is no longer the person who was notified.
- **Cascades already in the schema.** Events cascade to participants,
  claims, and payments. `users` cascades to sessions and claims.
  `payments.from/to_participant_id` are `restrict`.
- **Email.** `sendEmail` (`src/lib/email.ts`) takes `{ to, subject, text,
  html }`, returns false and logs on failure, and prints to the console when
  `RESEND_API_KEY` is unset. Email copy lives in `src/content/en/email.ts`;
  each function returns `EmailContent` with `text` and `html` built by
  `renderEmailHtml` (`src/lib/email-html.ts`: wordmark, heading, body, one
  button, small-print link notes; it escapes everything). `appBaseUrl()`
  builds absolute links. `invitationEmail` and `sendInvitation` in
  `actions.ts` are the pattern: awaited in the request, errors caught and
  logged.
- **Account page.** `(app)/account/page.tsx` renders `ProfileForm`,
  `SignInCard`, `PreferencesCard`, and `DataCard`. `PreferencesCard` holds a
  disabled "Email notifications" checkbox (`account.preferences.notifications`
  and `notificationsHint`, whose hint promises "new receipts", which this
  change doesn't deliver). Settings forms post `account-actions.ts` actions
  that act on `requireSession("/account")`'s user and redirect to
  `/account?saved=<code>` (copy in `account.saved`) or `?error=<code>`. The
  `account-settings` spec lists email notifications under "Planned account
  settings are shown disabled".
- **Patterns to copy:**
  - `src/lib/account-actions.ts` and `src/lib/account.ts`: a server action
    over a testable lib function;
  - `(app)/account/page.tsx`: `requireSession("/account")` for the redirect
    back after sign-in;
  - `ui/section-card` (takes an `id`), `ui/setting-row`, `ui/avatar`,
    `ui/submit-button`, `ui/empty-state`;
  - `formatCents(cents, currency)`, with the tab's `currency`;
  - `formatTimestampDay` and `SERVER_TIME_ZONE` (`src/lib/timestamps.ts`)
    for dates. A server component passes `SERVER_TIME_ZONE`; never call
    `toLocale*` on a timestamp in a client component's render.
- **Copy** lives in one `src/content/en/` module per page.

## Goals / Non-Goals

**Goals:**

- Write a notification, and send its email, in the same request as the
  action that causes it. No background jobs or queues.
- Store references, not rendered text. Names, tab names, and amounts are
  joined at read time so they stay current and no copy is stored.
- The channels are independent: in-app and email are separately switchable
  per category, and neither depends on the other.
- No client JS in the bell. It's a `<details>`, and opening or marking
  notifications read uses forms that post server actions.
- One small read per signed-in page for the header.

**Non-Goals:**

- A generic event bus or "activity feed" abstraction. The five types are
  written explicitly at their call sites.
- Digests, batching, push, or one-click unsubscribe (see proposal).

## Decisions

### One table that references its subject

`notifications` in `src/db/schema.ts`:

| column | type | notes |
| --- | --- | --- |
| `id` | serial PK | |
| `user_id` | int, not null → `users` cascade | recipient |
| `type` | text enum | `added_to_tab`, `claim_requested`, `claim_approved`, `claim_denied`, `payment_recorded` |
| `event_id` | int, not null → `events` cascade | every type is about one tab |
| `actor_user_id` | int → `users` set null | who did it; null renders the fallback name |
| `claim_id` | int → `participant_claims` cascade | the three claim types |
| `payment_id` | int → `payments` cascade | `payment_recorded` |
| `read_at` | timestamp | null = unread |
| `created_at` | timestamp, not null, `$defaultFn(() => new Date())` | |

- **Constraints:** a check ties the type to its reference
  (`claim_*` ⇒ `claim_id` not null; `payment_recorded` ⇒ `payment_id` not
  null).
- **Indexes:**
  - `(user_id, created_at)` for the bell and the page;
  - `claim_id` for the update `decideClaimAction` makes.
- **Migration:** one generated migration in `drizzle/` (the next number
  after `0019`; let `pnpm db:generate` name it), adding the two tables only.
  Rolling back the code leaves unused tables behind, which is harmless.

**Cascades give "notifications follow their tab" for free:**

- deleting a tab removes its rows;
- deleting a payment removes its notification;
- deleting a guest participant removes its claims and their notifications.

Approved and denied are two types rather than one type plus a status
column. The claim's own status could change again later (deny, then
re-request), and the notification should say what happened at the time.

- *Alternative:* store a rendered message. It would go stale on renames,
  put copy in the database, and block localization.
- *Alternative:* derive notifications from the existing tables (claims,
  payments, participants' `addedAt`) with no new table. There's nowhere to
  keep read state, "added by whom" isn't recorded anywhere, and every
  header render would query four tables.

### Preferences: one row per user and category

Five types are too fine for a settings page, and a claim request and its
answer are different things to different people. The settings use four
**categories**, and `src/lib/notification-prefs.ts` maps type to category:

| category | types |
| --- | --- |
| `added` | `added_to_tab` |
| `claim_requests` | `claim_requested` (you're the owner) |
| `claim_answers` | `claim_approved`, `claim_denied` |
| `payments` | `payment_recorded` |

`notification_preferences` in `src/db/schema.ts`:

| column | type | notes |
| --- | --- | --- |
| `user_id` | int, not null → `users` cascade | |
| `category` | text enum (`NOTIFICATION_CATEGORIES`) | |
| `in_app` | boolean, not null | |
| `email` | boolean, not null | |

Primary key `(user_id, category)`. **A missing row means the defaults**
(`DEFAULT_PREFERENCES`: `in_app` and `email` both true), so new and existing
accounts need no backfill and a later category needs no migration of data.
Saving writes all four rows with an upsert in one statement, in one
transaction.

- *Alternative:* boolean columns on `users`. Eight columns, and every new
  category is a migration of `users`.
- *Alternative:* a JSON column. No constraint on keys and awkward to query.
- *Default on for email, including for existing accounts.* A person who
  never opted in starts getting email after the deploy. The email footer
  links straight to the switches. Flagged as an open question.

`notification-prefs.ts` is pure apart from one read:

- `categoryOf(type)`;
- `resolvePreferences(rows)`: fills in defaults for missing categories;
- `getPreferencesFor(userIds)` (in `queries.ts`): one query for many
  recipients, returning a `Map<userId, Record<category, {inApp, email}>>`.

### Who gets a notification: `src/lib/notifications.ts`

This module holds no copy. It exports:

- `paymentRecipients({ fromUserId, toUserId, actorUserId })`: the linked
  user ids of the sender and recipient, minus the actor, de-duplicated. Pure,
  with a unit test.
- `notify(drafts)`, where a draft is `{ type, recipientUserId, actorUserId,
  eventId, claimId?, paymentId? }`:
  1. drops drafts whose recipient equals the actor, and de-duplicates;
  2. reads the recipients' preferences in one query;
  3. inserts a `notifications` row for each draft whose category has
     `inApp` on;
  4. for each draft whose category has `email` on, loads the display
     context (below) and sends `notificationEmail(...)` to the recipient's
     account email with `sendEmail`.

  Every step is wrapped so a failure is `console.error`ed (no addresses, no
  message bodies) and never fails the money or people write before it, the
  same stance as `sendInvitation`. A failed insert doesn't stop the email
  and the reverse. Emails are awaited in the request, like invitations.
- `markClaimNotificationsRead(claimId)`.

**Display context.** The email needs the same names and amounts the list
does, and an email-only notification has no row to join. `queries.ts`
builds both from one mapper, `toNotificationView`:
`getNotificationContext(draft)` loads tab, actor, guest, and payment data for
a draft and returns a `NotificationView` minus `id`, `read`, and `waiting`;
the list queries return the full view. The recipient's `email` and the
tab's `currency` come with it.

**Call sites in `actions.ts`, each after the main write succeeds:**

- `createEventAction`: for each `created` row with `userId` other than the
  creator, `added_to_tab`. The creator's own auto-added row is not in
  `created`.
- `addParticipantAction`: when the new row has a `userId`, send it
  `added_to_tab`. Invited rows (an `email`, no `userId`) get only the
  existing invitation email.
- `requestClaimAction`: make the transaction return `{ participantId,
  claimId }`, with `claimId` set only when it inserted a row (not the
  harmless repeat). When `claimId` is set and `getEventOwnerId` returns an
  owner, send the owner `claim_requested`.
- `decideClaimAction`: after the transaction or update, send the requester
  `claim_approved` or `claim_denied`, then
  `markClaimNotificationsRead(claim.id)`. Neither side effect runs when the
  approve path redirected on a `ParticipantError`.
- `createPayment`: `.returning({ id })` on the insert, take the `userId` of
  the from and to participants from `ctx.participants`, and send
  `payment_recorded` to `paymentRecipients(...)`.

**Not hooked:**

- Linking through invitation (`auth/verify/route.ts`, `auth-actions.ts`,
  `invite-claim.ts`). The person acted themselves, from an email.
- `updatePaymentAction` and `deletePaymentAction`. Rows are read live, and
  delete cascades.
- `transferOwnershipAction`. Not a notified event in this change.

### What counts as needing attention

A notification needs attention when it's unread, or when it's a
`claim_requested` whose claim is still `pending` **and whose recipient still
owns the tab**. Both parts are joined from `participant_claims.status` and
`events.owner_id` at read time, not stored, so a claim decided anywhere, or
a tab handed to someone else, stops waiting with no extra write. (Without the
owner check, the previous owner would see a claim they can no longer answer
as waiting forever.) `decideClaimAction` also marks the claim's
notifications read, so a decided claim never lingers as unread. "Mark all
read" sets `read_at` and leaves still-waiting claims waiting, as the spec
requires.

### Reads in `src/lib/queries.ts`

- `getNotificationSummary(userId)`: the attention count (one `count(*)`
  with the claim and event joins) and the latest 5 as `NotificationView`s.
  The header calls it only when there's a viewer.
- `getNotifications(userId, limit = 50)`: the list for the page.
- `getNotificationPreferences(userId)` for the account page, and
  `getPreferencesFor(userIds)` for `notify`.

The list queries return a `NotificationView`:

```ts
{ id, type, createdAt, read, waiting,
  tab: { name, shareToken, currency },
  actorName: string | null,           // users.displayName; null when deleted
  guestName?: string,                 // claim types: the claimed participant
  payment?: { amountCents, fromName, toName,
              direction: "to_you" | "from_you",
              actorIsCounterpart: boolean } }
```

They're built from one query with left joins:

- `events` for the tab;
- `users` as the actor;
- `participant_claims` → `participants` for the guest name;
- `payments` → `participants` for the from and to names.

The payment's `direction` comes from comparing the payment's participants'
`userId` with the recipient. Every query filters on
`notifications.user_id = userId`, where `userId` comes from the session.

### Header: the bell

The bell is a second `<details>` in the header `<nav>`, **before** the
picture menu (so the order is "How it works", "New tab", bell, picture). The
picture menu is unchanged. Both `<details>` get `name="header-menu"`, which
makes them an exclusive group: opening one closes the other, with no client
JS. If that attribute isn't supported in a target browser, the worst case is
both panels open at once, each anchored to its own button.

**Component:** `src/components/notifications/notification-bell.tsx`, an async
server component given the viewer's id. It calls `getNotificationSummary`
and renders:

- a `<summary>` styled like the picture menu's (same hover surface, focus
  ring), holding an inline bell SVG (`aria-hidden`, like the chevron) and,
  when the count is above zero, a count badge: `bg-accent`, white text, at
  least `text-xs`, capped at "9+", `aria-hidden`, with a 2px
  `ring-background` ring. It's a badge rather than a dot because it also
  carries how many people are waiting.
- `aria-label`: `notifications.bell.none` with no attention, otherwise
  `fillPlural(count, notifications.bell.withCount)` ("Notifications, 3
  need your attention").
- the panel, `paper-card absolute right-0 z-30 mt-2`, `w-80` with
  `max-w-[calc(100vw-3rem)]`, so at 390px it stays inside the 24px page
  padding. It holds a heading, the `NotificationList` (`variant="menu"`),
  then a row with "See all" (`/notifications`) and, when anything is unread,
  a "Mark all read" form.

**Other components** in the new `src/components/notifications/` folder:

- `notification-list.tsx`: the `<ul>` and the empty state, shared by the
  panel and the page.
- `notification-item.tsx`: one item.
- `mark-all-read-button.tsx`: a form with a `SubmitButton`.

**Each item is a `<form action={openNotificationAction}>`** with a hidden
`id` and a full-width text-left button.

- *Alternative:* a GET link to a route handler that marks it read. `Link`
  prefetching could mark items read without a click, and a GET with side
  effects is wrong anyway.

**Inside an item:**

- The line is a `<Fill>` template with names in `font-medium` and the amount
  in mono `tabular-nums`. The tab name is a second, muted line.
- Unread items get a small accent dot plus visually hidden "Unread" text.
- Waiting claims get a visible "Needs your answer" label, so the marks don't
  rely on color.
- Read items use `text-stone-600`.
- On the page, items also show the day via `formatTimestampDay(createdAt,
  SERVER_TIME_ZONE)`, rendered by a server component, so no hydration
  mismatch.
- Chrome text is sentence case: no `uppercase` or wide tracking, nothing
  under `text-xs`.

### Payment wording

Two templates by direction keep sentences whole, per the copy rules:

- `paidYou`: "{from} paid you {amount}";
- `youPaid`: "You paid {to} {amount}".

When the actor isn't the other person (an owner recording for a guest), a
`recordedBy` line, "Recorded by {actor}", is added. The amount is
`formatCents(payment.amountCents, tab.currency)` from the live row. The
notification copies no money and does no math. The email uses the same
templates, so there's one wording per event.

### Email

`notificationEmail(view, { eventUrl, settingsUrl })` in
`src/content/en/email.ts` returns `EmailContent`:

- **Subject:** one template per type, with the tab name
  (`'{actor} added you to "{eventName}"'`, `"Sam asked to join …"`, and so
  on). The actor's display name is user-typed text, escaped by
  `renderEmailHtml` in HTML and inert in the subject and text.
- **Body:** the same line as the in-app item, plus the recorded-by line
  where it applies.
- **Button:** "Open the tab" to `appBaseUrl() + /e/{token}`, with `#claims`
  for `claim_requested` and `?view=settle` for `payment_recorded`. These
  links need no sign-in to view; a claim decision needs the owner signed in,
  and the tab page already handles that.
- **Notes:** the button's fallback URL, and "Change which emails you get"
  linking to `appBaseUrl() + /account#notifications` (the card has that
  `id`). `/account` sends a signed-out person to sign in and back.
- Both `text` and `html` are returned, as for the other emails.
- Recipient is `users.email` of the recipient account, never a participant
  email. The email carries no other person's address.
- Email goes out for any enabled category even when the recipient has the
  tab open elsewhere; no presence check.

No rate limit beyond the one-per-event rule: each recipient gets at most one
email per event, and the events are human actions. `loginTokenRateOk` is for
sign-in links and doesn't apply. If a payment spree becomes a problem, that
is the digest follow-up.

### Server actions: `src/lib/notification-actions.ts`

These follow `account-actions.ts`. The form never carries a user id.

- `openNotificationAction(formData)`:
  1. `requireSession("/notifications")`;
  2. load the row by `id` **and** `user_id = session user`. If there's
     none, redirect to `/notifications` (no detail leaks);
  3. set `read_at` if it's null;
  4. `revalidatePath("/", "layout")`;
  5. redirect to the target:
     - `/e/{token}#claims` for a claim request that is still waiting;
     - `/e/{token}?view=settle` for a payment;
     - otherwise `/e/{token}`.
- `markAllNotificationsReadAction(formData)`: sets `read_at` on the session
  user's unread rows, revalidates the layout, and redirects back to a
  `returnTo` path. That path is accepted only when it starts with `/` and
  not `//` (and not `/\`). Otherwise it goes to `/notifications`.

### Settings: the notifications card

`src/components/account/notifications-card.tsx`, a `SectionCard` with
`id="notifications"` and heading `account.notifications.heading`, placed
after the preferences card. It's one form:

- a short intro line, then one row per category: the category's label and
  hint on the left, and two checkboxes on the right labeled "In the app"
  and "By email". Each checkbox has its own accessible name that includes
  the category ("Payments, in the app"), via a visually hidden or
  `aria-label` string built with `fill`. Checkboxes use `accent-accent`
  like the existing one.
- one Save button (`SubmitButton`, `common.pending.saving`).
- field names `inApp.<category>` and `email.<category>`. Unchecked boxes
  are absent from `FormData`, so the action reads every category and treats
  absence as off.
- the card remounts after a save (`key` of the stored values), like the
  preferences card.

The action: `updateNotificationPreferencesAction` in `account-actions.ts`
calls `requireSession("/account")`, then `updateNotificationPreferences(
user.id, prefs)` in `account.ts`, then `revalidatePath("/", "layout")` (the
bell count can change) and `redirect("/account?saved=notifications")`.
`updateNotificationPreferences` takes only known categories and ignores
anything else, so a tampered form can't write rows for other keys. Copy:
`account.notifications` for the card and `account.saved.notifications`. The
preferences card loses its disabled row and the `account.preferences`
`notifications` and `notificationsHint` strings.

### Link targets

Both already exist: the claim requests card has `id="claims"`
(`claim-requests.tsx`), and `?view=settle` opens the Settle up tab, which
holds the payments (`EVENT_VIEWS` in `event-view.ts`).

### Page and copy

- **Page:** `src/app/(app)/notifications/page.tsx` calls
  `requireSession("/notifications")`, reads `getNotifications`, and renders
  `AppFrame width="max-w-xl"` with a heading, a mark-all-read action,
  `NotificationList variant="page"`, and a link to the notification
  settings. Metadata `export const metadata: Metadata = meta.notifications`.
- **Copy:** a new `src/content/en/notifications.ts` holds the bell label
  (`bell.none`, `bell.withCount` as `{ one, other }`), the panel heading,
  the page heading, the empty state, see all, mark all read, unread, needs
  your answer, the `{actor}` fallback ("Someone"), `lines` (one template per
  type and payment direction), `recordedBy`, and the link to settings. The
  settings card's copy lives in `content/en/account.ts` since it's on that
  page. `"use client"` modules never import the server-only email module,
  and none of these components is a client component.

### Access

This is a new read and write surface, scoped like account writes. Every read
and write filters on the session user, and no endpoint takes a user id. The
preference action is an account write (`requireSession()`, own row only).
Content shown to a recipient, in the app or by email, is limited to what
they can already see on a tab they're in or own: tab name, people's display
names, the guest's name, and the amount. **No change to who can read or
write tabs, claims, or payments.** Add both new actions to the "Account
writes" list in `AGENTS.md` (the preference action) and describe the
notification reads and writes beside it.

## Risks / Trade-offs

- **Extra queries on every signed-in page.** Mitigation: an indexed count
  and a 5-row list for one user. Signed-out pages skip them. If it ever
  shows up, cache the summary per request or move to an `EXISTS` check plus
  a lazy panel.
- **Email latency and failure.** Sends are awaited, so a slow Resend call
  slows the action, as invitations do today. Mitigation: failures are
  caught and logged, never surfaced. Check whether `after()` from
  `next/server` is available in this Next version (`node_modules/next/dist/
  docs/`) before adopting it; the awaited form is the fallback.
- **Existing users start getting email.** Default on is opt-out. Mitigation:
  every email links to the switches; the choice is an open question.
- **Repeated deny-and-request floods the owner.** Mitigation: there's only
  one pending request per guest and requester, and each new request follows
  a denial the owner chose. Add a cool-down if it happens in practice.
- **A failed notification insert or email is silent.** Mitigation: it's
  logged. That trade-off is deliberate: a recorded payment matters more
  than its notification.
- **A hash in a server-action redirect might not scroll.** Mitigation: the
  tasks verify `#claims` by hand. If the router drops the fragment, fall
  back to opening the tab's top.
- **No pruning.** Mitigation: the page shows the newest 50, and rows are
  small. Retention is a later change.
- **Notifications reveal the actor's display name to the recipient.**
  Mitigation: the recipient already sees that name on the shared tab. The
  email adds Resend as a handler of that text; the privacy page says so.
- **Two `<details>` in the header.** Mitigation: the `name` group closes
  one when the other opens; check it by hand on a phone width.

## Migration Plan

1. Add both tables to `schema.ts`, then run `pnpm db:generate` and commit
   the migration with it.
2. Deploy. Preview and production builds run `db:migrate`. The migration
   only adds tables, so it's safe to run before the code that uses it.
   Check which database the Preview environment points at before previewing.
3. **No backfill.** Notifications start from the deploy, and a missing
   preferences row means the defaults. Claims already pending don't get
   notifications; the tab page still lists them.
4. **Rollback:** revert the code. The tables can stay, or a follow-up
   migration can drop them.
