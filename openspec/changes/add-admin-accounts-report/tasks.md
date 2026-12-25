# Tasks

## 1. Report

- [ ] 1.1 Add `getAdminAccountsPage({ limit, offset }, now)` to `src/lib/queries.ts`. Verify:
      `src/lib/__tests__/admin-reports.integration.test.ts` checks order, ties, active, Google, tab counts, an invited
      email without an account, and 20 / 20 / 5 paging.
- [ ] 1.2 Add the `accounts` copy to `src/content/en/admin.ts` and `accountsReport` to `src/lib/admin-reports.ts`, and
      declare it in the manifest between the other two. Verify: `src/lib/__tests__/admin-reports.test.ts`.
- [ ] 1.3 Dispatch `accounts` in `src/app/api/admin/v1/reports/[key]/route.ts`. Verify: a signed request to a running
      app answers the report, and an unsigned one gets 401.

## 2. Privacy and docs

- [ ] 2.1 Update the admin view sentence and the date in `src/content/en/privacy.ts`. Verify: `/privacy` shows both.
- [ ] 2.2 Update the Admin API and Machine calls notes in `AGENTS.md`. Verify: they match the code.

## 3. Integration

- [ ] 3.1 Run `pnpm lint:ox`, `pnpm lint:format`, `pnpm test` (also against a database) and `pnpm build`. Verify: all
      pass.
