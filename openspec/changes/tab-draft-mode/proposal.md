# Proposal

## Why

As soon as a tab has one receipt, Tab tells people who to pay and offers "Mark as paid". People pay early, while the group is still adding and fixing receipts. The owner needs a way to say "not ready yet".

## What Changes

- The owner can move a tab into draft and mark it ready again, from the event page.
- A draft suggests no transfers, offers no payment buttons, and refuses new payments on the server.
- A draft still shows balances, marked as not final. Receipts, people, and groups stay editable.
- A "Draft" tag shows on the event page and in the `/tabs` list.
- Marking a tab ready notifies the accounts that have a suggested transfer, under the existing Payments category. Going back to draft marks those notifications read.
- The privacy page lists the new notification email.
- Tabs are not drafts unless the owner chooses it; existing tabs don't change.

## Non-goals

- Freezing receipts when a tab is ready. Ready only opens payments.
- "Mark as settled" (still planned and disabled in settings).
- Choosing draft on the create form, or making new tabs drafts by default.
- Showing the amount owed in the notification or its email.
- Emailing guests or invited people who have no account.

## Capabilities

### New Capabilities

- `tab-draft`: a tab's draft state, who changes it, and what a draft shows.

### Modified Capabilities

- `payments`: new payments are refused on a draft.
- `viewer-summary`: on a draft the summary is a running total with no one to settle with.
- `notifications`: a "ready to settle up" notification and email.
- `events`: the `/tabs` list tags drafts.
- `balances`: suggested transfers aren't shown on a draft.

## Impact

- Schema: one column on `events` and its migration; a new notification type (no constraint change).
- Code: `src/lib/actions.ts`, `notifications.ts`, the event page, `your-move`, `payments-panel`, `event-header`, `tab-list`, `src/lib/queries.ts`, and copy in `src/content/en/` (including `privacy.ts`).
- Access: one new owner-only write. No new data is shown to anyone, and no new dependency.
