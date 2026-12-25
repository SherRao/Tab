# Proposal

## Why

The owner has no way to see how Tab is used (how many accounts and tabs there are, how many are active, how close
receipt scanning is to its monthly cap) or to open an arbitrary tab without being sent its link. The SherRao Admin
panel already reaches the owner's projects through a signed API and is locked to one GitHub account. Its
`add-project-reports` change adds read-only reports to that API, so Tab can offer its numbers and a list of every tab
there without adding an admin role, a new page, or any special case to Tab's own access rules.

## What Changes

- Tab carries a byte-for-byte copy of the Admin repo's `src/lib/admin-contract.ts` (with a pinned-hash test), taken
  after `add-project-reports` is released.
- New signed routes under `/api/admin/v1/`: `GET /manifest` and `GET /reports/:key`. They accept only requests
  signed with a secret from `ADMIN_API_SECRETS` (HMAC over method, path, query, timestamp and body, checked in
  constant time, five-minute window), answer 404 when no secret is configured, refuse previews, and use no session.
- The manifest names the project and its origin and declares two reports, with no sections, no flags, no uploads,
  and saving disabled (Tab has no content to edit).
- **Overview** report: accounts (with new in the last 7 and 30 days), accounts active in the last 30 days, Google
  connections, tabs (with new in 7 and 30 days), people on tabs (linked, invited, guest), receipts, payments, and
  receipt scans this month against the monthly cap.
- **All tabs** report: every tab, newest first, 20 per page, with its name linking to its `/e/<token>` page, created
  date, owner's username, people, receipts, and receipts total in the tab's currency.
- **Widened machine-call rule.** Today a machine call answers only a status, a version and counts. These routes also
  answer tab names, owners' usernames, and share links, to the signed Admin panel only. AGENTS.md's access tiers and
  the spec say so explicitly.
- The privacy page's "Who can see it" names the private admin view of every tab (name, owner's username, link,
  counts), and its last-updated date changes.

## Non-goals

- No superadmin account, role, or schema change; Tab's viewing and write rules are untouched. Opening a link from
  the panel is the same as opening any shared link.
- No content editing through Admin (no sections, uploads, or saves).
- No platform-wide money totals: tabs use different currencies, and summing them would be wrong.
- No emails, participant names, receipts, or balances in any report.
- No changes to `/tabs` ("My tabs").
- Registering Tab in the Admin panel's project list is a follow-up in the Admin repo once this ships.

## Capabilities

### New Capabilities

- `admin-reports`: the signed admin API (who may call it, what it refuses) and the Overview and All tabs reports
  (what each figure counts, ordering, paging, links).

### Modified Capabilities

- `privacy-policy`: the page discloses the operator's admin view of every tab.

## Impact

- **Depends on** `add-project-reports` in SherRao/Admin being released first; Tab copies its contract file.
- **Code:** `src/lib/admin-contract.ts` (copied, excluded from oxfmt via `.oxfmtrc.json` since it uses Admin's
  formatting), `src/lib/admin-api.ts` (signed-route wrapper), `src/lib/admin-reports.ts` (builds the report answers),
  `src/lib/queries.ts` (two reads), `src/lib/scan-limits.ts` (export the monthly count and cap),
  `src/app/api/admin/v1/manifest/route.ts`, `src/app/api/admin/v1/reports/[key]/route.ts`,
  `src/content/en/admin.ts` (report titles and labels, server-only), `src/content/en/privacy.ts`, tests, AGENTS.md,
  `.env.example`.
- **Who can read what:** a holder of `ADMIN_API_SECRETS` can read every tab's name, owner username and share link.
  That secret lives only in Vercel Production (Tab) and as `PROJECT_TAB_SECRET` in the Admin panel's Production.
- **No schema change, no new dependency.**
