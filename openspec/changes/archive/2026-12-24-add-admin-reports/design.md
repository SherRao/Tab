# Design

## Context

See proposal.md for why. The Admin panel's `add-project-reports` change defines the wire format: a manifest with
optional `reports`, and `GET /reports/:key?limit&offset` answering `{ stats, table }` with display strings and links.
The Admin repo owns `admin-contract.ts`; every project keeps an identical copy pinned by hash. The Recipes project
already implements the server side (`src/lib/admin-api.ts`: a `signed` wrapper around `verify` with
`ADMIN_API_SECRETS`, `json` with `Cache-Control: no-store`, and `refuse`), which this design mirrors.

Tab's existing machine call, `POST /api/releases/announce`, uses a bearer token and answers only counts. Tab already
has every value the reports need: `users.createdAt`, `sessions.expiresAt` (renewed on use, 30-day TTL),
`user_identities`, `events` (`shareToken`, `ownerId`, `currency`, `createdAt`), `participants` (`userId`, `email`, the
`linked` / `invited` / `guest` states in `src/lib/participants.ts`), `expenses.totalCents`, `payments`,
`receipt_scans`. `formatCents` formats a tab's total in its currency; `appBaseUrl()` gives the public origin.

## Goals / Non-Goals

**Goals:**

- Answer both reports with a handful of aggregate queries, not per-tab loops.
- Keep every existing access rule as it is; the only new reader is the signed panel.

**Non-Goals:**

- Admin-side pages or registration (the Admin repo's changes).
- Computing balances. The All tabs total is the receipts sum `/tabs` already shows, not anyone's net.

## Decisions

### HMAC signature, not a bearer token

The announce route uses a bearer token because GitHub Actions calls it. The panel already signs every request with
the shared contract's `sign` and every project checks it with `verify`, which also binds the path, query and body and
rejects replays after five minutes. Tab uses the same, so the panel needs no Tab-specific code. The secret list is
`ADMIN_API_SECRETS` (comma-separated, for rotation), the name the other projects use. It exists only in Vercel
Production; with none set the routes answer 404, like the announce route without its secret, and a preview answers
403.

### Files

- `src/lib/admin-contract.ts`: copied from Admin unchanged. Admin's file uses four-space indentation and a wider print
  width, so `.oxfmtrc.json` lists it in `ignorePatterns`; otherwise `pnpm lint:format` would demand reformatting and
  break the byte-for-byte rule. `src/lib/__tests__/admin-contract.test.ts` pins its SHA-256 and names `SherRao/admin`
  in the failure, as the spec in the Admin repo requires.
- `src/lib/admin-api.ts`: `signed(handler)` (preview check, secrets, `verify`, bare 401), `json`, and `refuse`. Port
  of the Recipes helper without the section/save parts. The panel reads every answer but a 401 as JSON, so a refusal
  it can reach (400 bad paging, 404 unknown report, 403 preview) is the contract's `Rejection`
  (`{ ok: false, message, fieldErrors: [] }`), as Recipes' `refuse` sends; a bare 404 or 400 would mark the whole
  project unavailable. With no secret configured the route answers an empty 404, like the announce route. Refusal
  messages live in `content/en/admin.ts`.
- `src/app/api/admin/v1/manifest/route.ts` and `src/app/api/admin/v1/reports/[key]/route.ts`: thin `GET` handlers.
  The report route dispatches `overview` and `tabs`; anything else is 404.
- `src/lib/queries.ts`: `getAdminOverviewCounts(now)` and `getAdminTabsPage({ limit, offset })`.
  - Overview: one query per table using `count(*)` with `filter (where created_at >= …)` for the 7- and 30-day
    windows; active accounts as `count(distinct user_id)` from sessions with `expires_at > now`; participant states
    in SQL that mirror `participantState` in `src/lib/participants.ts`: `user_id is not null` (linked), else
    `email is not null and invited_at is not null` (invited), else guest. A test seeds one of each and checks the
    SQL counts agree with `participantState`.
  - Tabs page: one query over `events` left-joined to the owner's `users.username`, with correlated `count`s of
    participants and expenses and `coalesce(sum(total_cents), 0)`, ordered `created_at desc, id desc`, `limit + 1`
    rows to compute `hasMore` without a second count; a separate `count(*)` for the figure.
- `src/lib/scan-limits.ts`: export `monthlyScanUsage(now)` returning `{ used, limit }` using the existing private
  `monthStart` and `monthlyLimit`, so the cap shown is the one enforced.
- `src/lib/admin-reports.ts`: `overviewReport(counts)`, `tabsReport(page, origin)`, `parsePaging(searchParams)`, and
  `adminManifest(origin)`. Pure: counts in, `ReportPage` out, formatting through `formatCents`, `Intl.NumberFormat("en-US")`
  for counts, and `formatTimestampDay` (UTC) for created dates. It reads copy from `@/content/en/admin`, as
  `src/lib/event-errors.ts` reads `content/en/event.ts`, so labels stay in content.
- `src/content/en/admin.ts`: report titles, descriptions, figure labels and hints (`fill` templates like
  `+{week} in 7 days · +{month} in 30 days`, `{used} of {limit}`), column labels, the saving-disabled reason. Added to
  the server-only list in `src/content/__tests__/client-imports.test.ts`.

### Who can read or write what

No change to sessions, viewing, writes, owner-only actions, payments, account writes or notifications. One new reader:
whoever holds an `ADMIN_API_SECRETS` value can read aggregate counts and, per tab, its name, created date, owner's
username, share link, counts and receipts total. Anyone holding a share link could already see far more of that tab.
The machine-call tier in AGENTS.md is widened to say these routes may answer those fields to the signed panel only;
the announce route's rules stay as they are.

No schema change, no migration, no new dependency.

### Paging values

`parsePaging` accepts digit-only strings, `limit` 1–100 (default 20), `offset` ≥ 0 and a safe integer (default 0),
and otherwise answers 400 so a malformed panel request is visible rather than silently clamped.

## Risks / Trade-offs

- [A leaked `ADMIN_API_SECRETS` exposes every share link] → Production-only secret, rotation via the comma list,
  signature binds path and time. Accepted by the owner as part of this feature.
- [Correlated subqueries on every tabs page] → 20 rows per page, indexed by `event_id`; fine at current size.
- [Active accounts undercounts people who use Tab signed out] → The hint labels it as signed-in activity; anonymous
  viewers aren't tracked and won't be.
- [Copy file diverges from Admin's] → The pinned-hash test fails, naming the Admin repo.

## Migration Plan

1. Wait for `add-project-reports` to be released in Admin; copy its `admin-contract.ts`.
2. Merge this change; set `ADMIN_API_SECRETS` in Vercel Production only (never Preview, Development, or
   `NEXT_PUBLIC_`), and document the variable in `.env.example` with no value.
3. In Admin, register `tab` with `secretEnv: "PROJECT_TAB_SECRET"` set to the same value.

Rollback: unset `ADMIN_API_SECRETS` (routes answer 404) or revert the change; nothing is stored.
