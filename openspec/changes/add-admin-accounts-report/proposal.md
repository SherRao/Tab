# Proposal

## Why

The Admin panel's Overview says how many accounts Tab has, but not whose they are. The owner wants to see each
account's email, username, and display name without querying the database.

## What Changes

- A third report, **Accounts**, in the admin API: every account, newest first, 20 per page, with its display name,
  username, email, joined date, whether it's active (has an unexpired session), whether Google is connected, and how
  many tabs it's on. The panel already draws any report Tab declares, so it needs no change.
- The rule that the admin API never answers emails is narrowed: it may answer **account** emails, in this report only.
- `/privacy` says the operator's admin view lists accounts and what it shows about each.

## Non-goals

- No emails of invited people who have no account, no payment handles, and no Google email.
- No search, sorting, filtering, or export, and no actions on an account.
- Making the Overview's figures open a report. That needs a contract change in SherRao/admin first
  (`link-report-figures`), then a small follow-up here.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `admin-reports`: the manifest declares the Accounts report, and the report's contents and paging are specified.
- `privacy-policy`: the operator's admin view disclosure covers accounts.

## Impact

- `src/lib/queries.ts` (one read), `src/lib/admin-reports.ts`, `src/app/api/admin/v1/reports/[key]/route.ts`,
  `src/content/en/admin.ts`, `src/content/en/privacy.ts`, tests, `AGENTS.md`.
- **Who can read what:** whoever holds an `ADMIN_API_SECRETS` value can now also read every account's email. The secret
  still lives only in Tab's and the Admin panel's Production environments.
- No schema change, no contract change, no new dependency.
