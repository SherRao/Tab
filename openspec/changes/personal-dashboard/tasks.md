# Tasks

## 1. Filter and totals

- [ ] 1.1 Add `src/lib/dashboard-filter.ts`: parse the URL parameters into one filter and build the links back, keeping `split`. Verify: `src/lib/__tests__/dashboard-filter.test.ts` covers the default, 5, 10, an unknown count, open ends, a single day, blank ends, an impossible day, a reversed range, a range given with a count, and a repeated parameter.
- [ ] 1.2 Add `src/lib/dashboard.ts` with tab ordering, the filter, and the net position per currency. Verify: `src/lib/__tests__/dashboard.test.ts` asserts +666 and -334 cents staying separate, settled counted, drafts left out, two currencies kept apart, the filter ignored, and last 5 by start date with the creation day as fallback.
- [ ] 1.3 Add spending by month and by tab to `src/lib/dashboard.ts`, with the top-five split. Verify: `dashboard.test.ts` asserts 334 and 333 cents for the two-receipt tab, 333 with only the second month in range, 667 for the whole tab, an undated receipt at a UTC month boundary, seven tabs giving five plus "Other", and split parts adding up to each month.
- [ ] 1.4 Add payments by person and payment history to `src/lib/dashboard.ts`. Verify: `dashboard.test.ts` covers a linked account merged across tabs, same-named guests kept apart, an invitee kept apart from their linked self, people without payments left out, and other people's payments left out.

## 2. Loading

- [ ] 2.1 Add `getDashboardTabs(userId)` to `src/lib/queries.ts` using the batched `...ForEvents` loaders. Verify: `src/lib/__tests__/dashboard.integration.test.ts`, run with `POSTGRES_URL` set, shows owned-but-not-on, invited, and claimed tabs left out, and the net position and whole-tab spending equal to the event page's ledger results.

## 3. Page

- [ ] 3.1 Add `src/app/(app)/dashboard/page.tsx` with the net position and the empty state, the first components in `src/components/dashboard/`, copy in `src/content/en/dashboard.ts`, and a title in `src/content/en/meta.ts`; add the folder, route, content module, query, and two lib modules to `AGENTS.md`. Verify: in the running app, a signed-out visit goes to sign-in and back, a new account sees the empty state, and the totals match the event pages.
- [ ] 3.2 Add the filter controls and range form in `src/components/dashboard/`, with copy in `src/content/en/dashboard.ts`. Verify: in the running app, each choice changes the URL, survives a reload, and replaces the previous one; a reversed range shows the error, keeps both dates, and shows only the net position; the controls work by keyboard and with JavaScript off.
- [ ] 3.3 Add the monthly chart with its split switch and legend, and the spending-by-tab list, in `src/components/dashboard/`, with copy in `src/content/en/dashboard.ts`. Verify: `src/components/dashboard/__tests__/dashboard-markup.test.ts` shows month, tab, and "Other" amounts as text; at 390px in the running app nothing overflows.
- [ ] 3.4 Add the by-person list and payment history in `src/components/dashboard/`, with copy in `src/content/en/dashboard.ts`. Verify: `dashboard-markup.test.ts` shows guests labelled with their tab and each section's empty message; in the running app, both sections match the payments on the event pages.
- [ ] 3.5 Link `/dashboard` from `src/app/(app)/tabs/page.tsx` and the picture menu in `src/components/layout/site-header.tsx`, with copy in `src/content/en/tabs.ts` and `src/content/en/common.ts`. Verify: both links open the page in the running app, and the menu reads My tabs, Dashboard, Account, Sign out.

## 4. Final check

- [ ] 4.1 Run `pnpm lint:ox`, `pnpm lint:format`, `pnpm test` with `POSTGRES_URL` set, and `pnpm build`. Verify: all pass and no integration test is skipped.
