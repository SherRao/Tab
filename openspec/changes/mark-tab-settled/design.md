# Design

## Context

Draft mode (`openspec/changes/tab-draft-mode`) already hides settle-up through a flag on `events`. Settled reuses that path and adds a write lock. Writes are in `src/lib/actions.ts`; some go through `requireEditableEvent`, others (`deleteExpenseAction`, `addParticipantsAction`, the payment actions) do not. See proposal.md - Why.

## Goals / Non-Goals

**Goals:** one stored settled flag, a server-side lock on every write that moves money, reuse of the draft-mode display path, and a daily auto-settle pass.

**Non-Goals:** a status lifecycle; any change to `ledger.ts`, `event-access.ts`, or `payments-access.ts`.

## Decisions

- **`events.last_activity_at` (`timestamp(3)`, not null, `defaultNow()`) and `events.settle_warned_at` (`timestamp(3)`, nullable).** The DB default lets the column be added to a table with rows; millisecond precision keeps the equality check below true for values read into JS. One `touchEvent` helper in `src/lib/` sets `last_activity_at` on every write to a tab's data (not scans, which store nothing on the tab); existing timestamps can't see edits or deletes. Account linking touches inside `linkAccount`, which covers claim approval and accepting an invitation; declining one touches in `declineInvitation`. A warning counts only if it is newer than `last_activity_at`, so activity cancels it without clearing anything. "Even for 7 days" needs no third column: balances change only through writes, so an even tab unchanged for 7 days has been even that long.
- **Auto-settle rules are a pure function in `src/lib/`** (state and `now` in; `settle`, `warn`, or nothing out). Balances come from the same ledger helpers as the event page.
- **A daily Vercel cron** (`crons` in `vercel.json`) sends `GET /api/tabs/auto-settle` with `Authorization: Bearer $CRON_SECRET`. It follows the machine-call rules of `api/releases/announce`: constant-time compare, previews refused, no session, no input, counts only, 404 without the secret. Both routes share those checks in `src/lib/machine-call.ts`. Vercel cron over a GitHub Actions schedule: no second copy of the secret, and it only runs against production. Working it out on page view was rejected, since it can't send the warning.
- **Each settle and warn is a conditional update** on `settled = false` and the `last_activity_at` that was read, so a concurrent change or a repeated run does nothing. Settling shares its code with `setSettledAction`. One tab's failure is logged and doesn't stop the rest. Candidates are unsettled, owned tabs unchanged for 7 days or more, paged by id so tabs that need nothing yet don't starve later ones.
- **New notification type `tab_settling`**, category `payments`, no actor, sent to the owner through `notify`. It stores no amount. `settle_warned_at` is set whether or not their settings let anything send.
- **`events.settled boolean not null default false`.** Matches `draft`; the default covers existing tabs. A status enum was considered, but two booleans that one action keeps exclusive are less churn than migrating `draft`.
- **`setSettledAction`, modelled on `setDraftAction`.** Owner-only, takes the wanted state, and its update matches owner id and the opposite value. Settling also sets `draft = false` in the same statement and calls `markTabReadyNotificationsRead`. `setDraftAction` matches `settled = false`.
- **The lock is a separate check from access.** `canEditEvent` still answers who may write; a new `ActionError` code `tab_settled` answers when. It goes in `requireEditableEvent` (expense save and update, scan, groups), `createPayment`, `updatePayment`, `deletePayment`, after their access checks. `deleteExpenseAction` and `addParticipantsAction` redirect with a `tab_settled` event error.
- **Currency:** `updateEventSettingsAction` refuses a *different* currency on a settled tab, checked in the update's `where` like the decimals rule. A disabled select submits nothing, which the action rejects as an unknown currency, so the form sends the current code in a hidden input beside it.
- **`event.settled` stays apart from `canEdit` in the UI.** `EventHeader` uses `!canEdit` to mean "you're not on this tab", so it gets its own `settled` prop to hide "Add receipt". `ReceiptList`, `BalanceList`, and `GroupManager` take `canEdit && !settled`. `BalanceList` also hides "Sign in to add people" when settled; its claim control doesn't depend on `canEdit` and stays. The settle tab's count is 0.
- **Suggestions:** `payableRecipientIds` and `isViewerPaid` receive `draft || settled`. `YourMove` and `PaymentsPanel` take a `settled` prop, since an empty transfer list would read as "all settled". History rows get `editable: false`.
- **Control:** its own section on the settings page, outside the save form, like `TransferOwnerForm`. Confirmation uses `ui/modal`; the page computes whether any net is non-zero with the same ledger helpers as the event page. The warning is a UI concern, so the server doesn't check it.
- **Tag:** generalize `ui/draft-tag` into a `ui/status-tag` used for both, rather than copying it.
- **Open pages** notice the change already: the event row is part of `getTabSnapshot`, which `tabVersion` hashes. The two clock columns are left out of the hash, since the page doesn't show them.
- `getParticipatingEvents` must select `settled`.

## Risks / Trade-offs

- [A save in flight while the owner settles may still land] → accepted, as for draft; the owner can reopen and fix it. Closing it needs a row lock in every write.
- [A settled tab can still show "You owe" on `/tabs` and balance rows] → the Settled tag explains it; the ledger is not rewritten.
- [Past edits weren't recorded] → an old tab edited recently looks stale; the warning covers unpaid ones and the owner can reopen.
- [A tab made well before a trip can lock] → accepted; the owner reopens it.
- [A large first run exceeds the function's time or the email limit] → each tab commits on its own, so the next day's run continues; a warning email that fails still starts the 3 days.
- [A new write action could forget the lock or `touchEvent`] → note both rules in `AGENTS.md` under access tiers, and test each action.

## Migration Plan

`pnpm db:generate` adds the columns; before it is applied anywhere, the new migration gets an `UPDATE` that backfills `last_activity_at` from the latest of `events.created_at`, `expenses.created_at`, `payments.created_at`, and `participants.added_at`. Add `CRON_SECRET` to Vercel Production before the deploy, or redeploy after adding it, since a deployment keeps the value it was built with; nothing auto-settles until then. Rolling back the code leaves unused columns, and settled tabs become editable again.
