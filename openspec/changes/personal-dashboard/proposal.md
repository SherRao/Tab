# Proposal

## Why

`/tabs` lists each tab, but nothing adds them up. Answering "how much do I owe overall?", "how much has Sam paid me over the last 5 tabs?", or "what did I spend each month?" means opening every tab and doing the sums by hand (issue #225).

## What Changes

- Add a signed-in page at `/dashboard` that sums up the tabs where the viewer is a linked participant:
  - **Net position**: the total they're owed and the total they owe, always current.
  - **By person**: what each person paid them and what they paid each person.
  - **Spending by month**: their own share of receipts per month as a bar chart, optionally split by tab.
  - **Spending by tab**: their own share of each tab's total, most recent first.
  - **Payment history**: the payments they sent or received, newest first.
- Add one filter at a time: last 5 tabs, last 10 tabs, all tabs (the default), or a date range. It applies to everything except the net position.
- Group every total and chart by currency. Nothing is converted.
- Link the page from `/tabs` and from the header's picture menu.

## Non-goals

- Spending by category (#228) and export (#224).
- Currency conversion: Tab has no exchange rates.
- Matching guests by name across tabs: two people can share a name.
- A summary inside `/tabs`: it would slow and crowd the list.
- Schema changes, new writes, or new access to anyone's data.

## Capabilities

### New Capabilities

- `personal-dashboard`: the signed-in viewer's own money across all their tabs: net position, people, spending, payment history, and the filters over them.

### Modified Capabilities

- `account-settings`: the header's picture menu gains a Dashboard link.

## Impact

- New route `src/app/(app)/dashboard/page.tsx`, components in `src/components/dashboard/`, and copy in `src/content/en/dashboard.ts`, plus entries in `common.ts`, `meta.ts`, and `tabs.ts`.
- New pure modules in `src/lib/` for the filter and the totals, and one new read in `src/lib/queries.ts`. `ledger.ts` is reused unchanged.
- Small edits to `src/app/(app)/tabs/page.tsx`, `src/components/layout/site-header.tsx`, and `AGENTS.md`.
- No migration, server action, public endpoint, or dependency. `/privacy` stays accurate: no new data is stored or shared.
