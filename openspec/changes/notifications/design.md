# Design

## Context

See proposal.md for why. The current state this design builds on:

- **Header.** `src/components/layout/site-header.tsx` is an async server
  component on every page. It loads the viewer with `getSessionUser()`
  (`cache()`d per request). The picture menu is a `<details>` with no client
  JS: a name/handle block, My tabs, Account, and a sign-out `<form>` posting
  a server action. Its `<summary>` has `aria-label={common.nav.accountMenu}`.
- **Places that write the events we notify on,** all in
  `src/lib/actions.ts`:
  - `createEventAction` creates the tab through `createEventRecord`
    (`queries.ts`), which returns the participant rows it made. An
    `account` entry produces a row with `userId` set.
  - `addParticipantAction` adds one row through `addParticipant`. It calls
    `requireSession()` without keeping the user, so it needs to keep it now
    to know who acted.
  - `requestClaimAction` inserts into `participant_claims`. When the same
    request is already pending, the partial unique index rejects the insert
    and the action swallows the error.
  - `decideClaimAction` sets `status` and `decidedAt` (owner-only, checked
    with `getEventOwnerId`).
  - `createPaymentAction` inserts a payment with `recordedByUserId`.
    Who may record it is decided by `src/lib/payments-access.ts`.
- **Cascades already in the schema.** Events cascade to participants,
  claims, and payments. `users` cascades to sessions and claims.
- **Patterns to copy:**
  - `src/lib/account-actions.ts`: server actions that act only on
    `requireSession()`'s own user;
  - `(app)/account/page.tsx`: `requireSession("/account")` for the redirect
    back after sign-in;
  - `ui/section-card` and `ui/avatar` for UI;
  - `formatCents` for money.
- **Copy** lives in one `src/content/en/` module per page.

## Goals / Non-Goals

**Goals:**

- Write a notification in the same request as the action that causes it.
  No background jobs or queues.
- Store references, not rendered text. Names, tab names, and amounts are
  joined at read time so they stay current and no copy is stored.
- No client JS. The menu stays a `<details>`, and opening or marking
  notifications read uses forms that post server actions.
- One small read per signed-in page for the header.

**Non-Goals:**

- A generic event bus or "activity feed" abstraction. The four types are
  written explicitly at their four call sites.
- Shaping rows for email now. Email will read the same rows later.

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
| `created_at` | timestamp, not null | |

- **Constraints:** a check ties the type to its reference
  (`claim_*` ⇒ `claim_id` not null; `payment_recorded` ⇒ `payment_id` not
  null).
- **Indexes:**
  - `(user_id, created_at)` for the menu and page;
  - `claim_id` for the update `decideClaimAction` makes.
- **Migration:** one generated migration in `drizzle/` (0015), adding a
  table only. Rolling back the code leaves an unused table behind, which is
  harmless.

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

### Who gets a notification: `src/lib/notifications.ts`

This module is pure and holds no copy. It exports:

- `paymentRecipients({ fromUserId, toUserId, actorUserId })`: the linked
  user ids of the sender and recipient, minus the actor, de-duplicated. It
  gets a unit test.
- `notify(rows)`: inserts rows, dropping any whose recipient equals the
  actor. It catches and `console.error`s failures, so a notification never
  fails the money or people write before it (the same stance as invitation
  emails in `createEventAction`).
- `markClaimNotificationsRead(claimId)`.

**Call sites in `actions.ts`, each after the main write succeeds:**

- `createEventAction`: for each created row with `userId` other than the
  creator, `added_to_tab`. The creator's own auto-added row comes from a
  separate `addParticipantRow` call and is not in `created`.
- `addParticipantAction`: keep `const user = await requireSession()`, and
  when the new row has a `userId`, send it `added_to_tab`.
- `requestClaimAction`: change the insert to `.returning({ id })`. Only
  when a row came back (not the swallowed duplicate) and `ownerId` is set,
  send the owner `claim_requested`.
- `decideClaimAction`: send the requester `claim_approved` or
  `claim_denied`, then call `markClaimNotificationsRead(claim.id)`.
- `createPaymentAction`: change the insert to `.returning({ id })`, look up
  the `userId` of the from and to participants (already in `ctx`), and send
  `payment_recorded` to `paymentRecipients(...)`.

**Not hooked:**

- Linking through invitation (`auth/verify/route.ts`, `auth-actions.ts`).
  The person acted themselves, from an email.
- `updatePaymentAction` and `deletePaymentAction`. Rows are read live, and
  delete cascades.

### What counts as needing attention

A notification needs attention when it's unread, or when it's a
`claim_requested` whose claim is still `pending`. The second part is joined
from `participant_claims.status` at read time, not stored, so a claim
decided anywhere stops waiting with no extra write. `decideClaimAction`
also marks the claim's notifications read, so a decided claim never lingers
as unread. "Mark all read" sets `read_at` and leaves pending claims
waiting, as the spec requires.

### Reads in `src/lib/queries.ts`

- `getNotificationSummary(userId)`: the attention count (one `count(*)`
  with the claim join) and the latest 5 as `NotificationView`s. The header
  calls it only when there's a viewer.
- `getNotifications(userId, limit = 50)`: the list for the page.

Both return a `NotificationView`:

```ts
{ id, type, createdAt, read, waiting,
  tab: { name, shareToken },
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

### Header: dot on the avatar, section in the menu

**Avatar and its label:**

- The `Avatar` in the `<summary>` gets wrapped in a `relative` span with an
  `absolute` `aria-hidden` dot at the top right: 8px, `bg-accent`, with a
  2px `ring-background` ring. This is the design from the dropped
  `header-claim-indicator` proposal.
- `aria-label` becomes `fillPlural(count, common.nav.accountMenuWithNotifications)`
  when the count is above zero.

**Menu:**

- It widens from `w-56` to `w-72` (288px), so two-line items aren't cramped.
  At 390px wide it still fits inside the 24px page padding.
- After the name/handle block comes a `NotificationList` (`variant="menu"`),
  then a row with "See all" (`/notifications`) and, when anything is
  unread, a "Mark all read" form. My tabs, Account, and Sign out follow
  unchanged.

**Components** live in a new `src/components/notifications/` folder:

- `notification-list.tsx`: the `<ul>` and the empty state, shared by the
  menu and the page.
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
- On the page, items also show the date (`Intl.DateTimeFormat`, month and
  day, plus the year when it isn't this year).

### Payment wording

Two templates by direction keep sentences whole, per the copy rules:

- `paidYou`: "{from} paid you {amount}";
- `youPaid`: "You paid {to} {amount}".

When the actor isn't the other person (an owner recording for a guest), a
`recordedBy` line, "Recorded by {actor}", is added. The amount is
`formatCents(payment.amountCents)` from the live row. The notification
copies no money and does no math.

### Server actions: `src/lib/notification-actions.ts`

These follow `account-actions.ts`. The form never carries a user id.

- `openNotificationAction(formData)`:
  1. `requireSession("/notifications")`;
  2. load the row by `id` **and** `user_id = session user`. If there's
     none, redirect to `/notifications` (no detail leaks);
  3. set `read_at` if it's null;
  4. `revalidatePath("/", "layout")`;
  5. redirect to the target:
     - `/e/{token}#claims` for a pending claim request;
     - `/e/{token}#payments` for a payment;
     - otherwise `/e/{token}`.
- `markAllNotificationsReadAction(formData)`: sets `read_at` on the session
  user's unread rows, revalidates the layout, and redirects back to a
  `returnTo` path. That path is accepted only when it starts with `/` and
  not `//`. Otherwise it goes to `/notifications`.

### Anchors

`SectionCard` gets an optional `id` prop on its `<section>`. `ClaimRequests`
passes `id="claims"` and `PaymentsPanel` passes `id="payments"`. Both get
`scroll-mt-6`, so the heading isn't flush with the top.

### Page and copy

- **Page:** `src/app/(app)/notifications/page.tsx` calls
  `requireSession("/notifications")`, reads `getNotifications`, and renders
  `AppFrame width="max-w-xl"` with a heading, a mark-all-read action, and
  `NotificationList variant="page"`. Metadata goes in `meta.notifications`.
- **Copy:** a new `src/content/en/notifications.ts` holds the heading, the
  empty state, see all, mark all read, unread, needs your answer, the
  `{actor}` fallback ("Someone"), and `lines`, one template per type and
  direction. `common.nav` gains `accountMenuWithNotifications`
  (`{ one, other }`).

### Access

This is a new read and write surface, scoped like account writes. Every read
and write filters on the session user, and no endpoint takes a user id.
Content shown to a recipient is limited to what they can already see on a
tab they're in or own: tab name, people's display names, the guest's name,
and the amount. **No change to who can read or write tabs, claims, or
payments.**

## Risks / Trade-offs

- **Extra queries on every signed-in page.** Mitigation: an indexed count
  and a 5-row list for one user. Signed-out pages skip them. If it ever
  shows up, cache the summary per request or move to an `EXISTS` check plus
  a lazy menu.
- **Repeated deny-and-request floods the owner.** Mitigation: there's only
  one pending request per guest and requester, and each new request follows
  a denial the owner chose. Add a cool-down if it happens in practice.
- **A failed notification insert is silent.** Mitigation: it's logged. That
  trade-off is deliberate: a recorded payment matters more than its
  notification.
- **A hash in a server-action redirect might not scroll.** Mitigation: the
  tasks verify `#claims` and `#payments` by hand. If the router drops the
  fragment, fall back to opening the tab's top.
- **No pruning.** Mitigation: the page shows the newest 50, and rows are
  small. Retention is a later change.
- **Notifications reveal the actor's display name to the recipient.**
  Mitigation: the recipient already sees that name on the shared tab.

## Migration Plan

1. Add the table to `schema.ts`, then run `pnpm db:generate` and commit the
   migration with it.
2. Deploy. Preview and production builds run `db:migrate`. The migration
   only adds a table, so it's safe to run before the code that uses it.
3. **No backfill.** Notifications start from the deploy. Claims already
   pending don't get notifications; the tab page still lists them.
4. **Rollback:** revert the code. The table can stay, or a follow-up
   migration can drop it.
