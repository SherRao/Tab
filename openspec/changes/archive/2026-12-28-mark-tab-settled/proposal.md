# Proposal

## Why

An owner has no way to close a tab once the group is done with it. "Mark as settled" sits disabled in tab settings, and anyone on the tab can keep changing receipts and payments afterwards (GitHub issue #206). Most finished tabs would never be closed by hand.

## What Changes

- The owner can mark a tab settled from tab settings, and reopen it later. The disabled checkbox becomes a working control.
- A settled tab is locked: no adding, editing, or deleting receipts, payments, people, or groups, and no receipt scans. The server refuses these, not just the page.
- People and groups are locked too because they move money: a receipt nobody is assigned to is shared by everyone, and group shares follow current members.
- A settled tab suggests no transfers, shows no payment handles, and offers no "Mark as paid".
- The owner may settle a tab whose balances aren't zero, after a warning. Balances stay as the ledger computes them.
- Settling ends draft. Reopening returns a ready tab.
- Tabs settle on their own: after 7 days unchanged when every balance is zero, otherwise after 30 days unchanged. Any change restarts the clock.
- With unpaid balances, the owner is warned in the app and by email at least 3 days before the tab settles itself.
- Existing tabs' clocks start from when things were last added to them, so stale ones are caught by the first runs.
- A "Settled" tag shows on the event page and in the `/tabs` list.

## Non-goals

- Filtering or grouping settled tabs on `/tabs`.
- Choosing or turning off the auto-settle periods.
- Recording payments that zero the balances on settling.
- Notifying or emailing anyone when a tab is settled or reopened; the only new message is the warning to the owner.
- Using a tab's event date to delay auto-settling.
- Freezing the tab's name, date, description, or claims.

## Capabilities

### New Capabilities

- `tab-settled`: a tab's settled state, who changes it, when it settles itself, what it locks, and what a settled tab shows.

### Modified Capabilities

- `event-settings`: mark as settled is no longer a planned, disabled control.

## Impact

- Schema: three columns on `events`, a migration with a backfill, and a new notification type.
- Code: `src/lib/actions.ts`, the event, settings, and expense editor pages, event components, `tab-list`, `src/lib/queries.ts`, a new cron route, `vercel.json`, the notification pipeline, and copy in `src/content/en/` (including `privacy.ts`).
- Access: one new owner-only write and one new machine call; existing writes get narrower. No new data is shown to anyone, and no new dependency.
- Operations: `CRON_SECRET` in Vercel Production; without it nothing auto-settles.
