# Tasks

Starts only after SherRao/Admin's `add-project-reports` is released.

## 1. Contract copy

- [x] 1.1 Copy Admin's released `src/lib/admin-contract.ts` to `src/lib/admin-contract.ts` unchanged, and add it to
      `ignorePatterns` in `.oxfmtrc.json`. Verify: `cmp` against the Admin file reports no difference, and
      `pnpm lint:format` and `pnpm lint:ox` pass.
- [x] 1.2 Add `src/lib/__tests__/admin-contract.test.ts` pinning the file's SHA-256 (failure message names
      `SherRao/admin`) plus a sign/verify round trip. Verify: `pnpm test src/lib/__tests__/admin-contract.test.ts`
      passes, and fails after editing one byte of the copy.

## 2. Signed routes

- [x] 2.1 Add `src/lib/admin-api.ts` with `signed`, `json` (`Cache-Control: no-store`) and `refuse` (a contract
      `Rejection` body): empty 404 with no `ADMIN_API_SECRETS`, 403 on `VERCEL_ENV=preview`, bare 401 on a failed
      `verify`. Verify:
      `src/lib/__tests__/admin-api.test.ts` covers no secret, preview, unsigned, wrong secret, wrong path, stale
      timestamp, either of two rotated secrets, and a session cookie with no signature.
- [x] 2.2 Add `src/content/en/admin.ts` (manifest name, saving-disabled reason, report titles and descriptions,
      figure labels and `fill` hints, column labels) and list it as server-only in
      `src/content/__tests__/client-imports.test.ts`. Verify: `pnpm test src/content` passes.
- [x] 2.3 Add `src/app/api/admin/v1/manifest/route.ts` answering `adminManifest(appBaseUrl())` from
      `src/lib/admin-reports.ts` (contract 1, two reports, no sections, flags or uploads, saving disabled, uploads
      off). Verify: a unit test that the answer `satisfies Manifest` and lists `overview` and `tabs`.

## 3. Overview report

- [x] 3.1 Export `monthlyScanUsage(now)` (`{ used, limit }`) from `src/lib/scan-limits.ts` using the existing
      `monthStart` and `monthlyLimit`. Verify: a case in the scan-limits integration test with scans before and after
      the 1st.
- [x] 3.2 Add `getAdminOverviewCounts(now)` to `src/lib/queries.ts` (accounts and tabs with 7/30-day windows, active
      accounts from unexpired sessions, Google identities, participants by state mirroring `participantState`,
      receipts, payments). Verify: `src/lib/__tests__/admin-reports.integration.test.ts` seeds rows at fixed ages and
      asserts each count. Because counts span every account, this test creates and drops its own
      `<db>_admin_reports` database, as `release-announcements.integration.test.ts` does.
- [x] 3.3 Add `overviewReport(counts)` to `src/lib/admin-reports.ts` (figures with thousands separators and the
      `fill` hints, no table). Verify: `src/lib/__tests__/admin-reports.test.ts` checks "+3 in 7 days · +5 in 30 days",
      "42 of 500", and an all-zero platform.

## 4. All tabs report

- [x] 4.1 Add `getAdminTabsPage({ limit, offset })` and the tab count to `src/lib/queries.ts` (owner username via left
      join, participant and receipt counts, `coalesce(sum(total_cents), 0)`, `created_at desc, id desc`,
      `limit + 1`). Verify: the integration test from 3.2 checks order, ties, a deleted owner, a tab with no receipts,
      and that 45 tabs page as 20 / 20 / 5 with `hasMore` true, true, false.
- [x] 4.2 Add `tabsReport(page, origin)` and `parsePaging(searchParams)` to `src/lib/admin-reports.ts` (name links to
      `<origin>/e/<token>`, created day in UTC via `formatTimestampDay`, total via `formatCents` in the tab's
      currency). Verify: unit tests assert CAD 1,050 + 2,001 cents → "CA$30.51", JPY 3,000 → "¥3,000", a zero total,
      the link, and that `limit=-1`, `limit=101`, `offset=abc` are rejected while missing values default to 20 / 0.
- [x] 4.3 Add `src/app/api/admin/v1/reports/[key]/route.ts` dispatching `overview` and `tabs` (400 on bad paging, 404
      on any other key). Verify: unit test of the dispatch, and a manual signed request (see 6.1).

## 5. Privacy and docs

- [x] 5.1 Add the admin-view sentence to "Who can see it" in `src/content/en/privacy.ts` and change its `updated`
      date. Verify: `/privacy` shows it in `pnpm dev`.
- [x] 5.2 Update AGENTS.md: the new routes and files in Architecture, `src/lib/admin-contract.ts` as a copy owned by
      SherRao/admin, and the Machine calls tier (HMAC-signed `/api/admin/v1/*`, Production-only
      `ADMIN_API_SECRETS`, may answer tab names, owner usernames and share links to the panel only). Add a commented
      `ADMIN_API_SECRETS=` to `.env.example`. Verify: the files read correctly.

## 6. Integration

- [ ] 6.1 With `pnpm dev` running and `ADMIN_API_SECRETS=dev-secret`, point a local Admin panel at
      `http://localhost:3000/api/admin/v1` via `ADMIN_PROJECTS` and check both reports, paging, and that a tab link
      opens the event page. Verify: described in the PR's Testing Notes.
- [x] 6.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, and the integration tests with
      `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass.

## Workflow follow-up

- In SherRao/Admin: register `tab` in `src/lib/projects.ts` with `secretEnv: "PROJECT_TAB_SECRET"`, and set the same
  value as `ADMIN_API_SECRETS` in Tab's Vercel Production.
- Archive this change after it merges.
