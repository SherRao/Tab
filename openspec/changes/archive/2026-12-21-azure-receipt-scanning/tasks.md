# Tasks

Tasks marked **(human)** need an Azure account, real receipts, or a phone. An
agent leaves them unchecked and says so in the PR.

## 1. Azure setup and accuracy check

- [x] 1.1 **(human)** Create an Azure Document Intelligence resource on the free (F0) tier. Touches no files. Verify: the resource page shows an endpoint, a key, and pricing tier F0. Done on 2026-12-16 in Canada Central; two made-up receipts (CAD and JPY) read correctly through `readReceipt` and were deleted afterwards. That checks the connection, not the accuracy in 1.2.
- [x] 1.2 **(human)** Run 10 to 20 real receipts through the `prebuilt-receipt` model in Document Intelligence Studio, including Japanese ones and at least one with a tip. Touches no files; don't commit the receipts. Verify: the PR or issue #215 records how many had every item price and the total right. If fewer than 8 in 10 did, stop and revisit the provider with `/opsx:update`. Done on 2026-12-21 by the maintainer, who tested real receipts and reports the results look good. The count of receipts that were fully right was not recorded, so the 8 in 10 bar is not shown as met in writing.

## 2. Draft mapping

- [x] 2.1 Add `src/lib/receipt-draft.ts` with `ReceiptDraft` (now with `merchant` and item `quantity`, without `confidence`) and the pure mapping in design D4. Add made-up Azure responses under `src/lib/__fixtures__/azure-receipts/` and tests in `src/lib/__tests__/receipt-draft.test.ts`. Verify: tests assert exact minor units for CAD and JPY, unit price × quantity (3 × 333 = 999), the 1-cent remainder (999 of 1000), an amount that doesn't fit the currency, summed tax lines, tax already in the prices, negative and weighed lines, text limits, and an empty result.

- [x] 2.2 Fill the purchase date and time as in design D4, in `src/lib/receipt-draft.ts` and `src/components/expense/draft-initial.ts`. Verify: `receipt-draft.test.ts` covers a full year, an era year, short numbers with one and with two likely orders, a future day, a missing year, and a time that can't be used; `receipt-editor-flow.test.ts` shows both reach the editor.

## 3. Azure client

- [x] 3.1 Add `src/lib/azure-receipt.ts` with `receiptScanEnabled` and the submit, poll, and delete calls in design D6, and document both variables plus `RECEIPT_SCAN_DAILY_LIMIT` (a number or `off`) and `RECEIPT_SCAN_MONTHLY_LIMIT` in `.env.example` and the README's variable table. Verify: `src/lib/__tests__/azure-receipt.test.ts`, with `fetch` stubbed and fake timers, covers success, one 429 retried then `scan_busy`, a wait too long to retry, quota errors, a 429 while polling, the 30-second timeout, a result URL on another origin being refused, and DELETE running after success, failure, and timeout, and once more after a 429.
- [x] 3.2 Check the status values, field names, and quota error in Azure's `2024-11-30` REST reference against the client, the mapping, and the fixtures in `src/lib/__fixtures__/azure-receipts/`. Verify: the fixtures match the documented response shape, and the PR links the pages used.

## 4. Scan limits

- [x] 4.1 Add the `receipt_scans` table to `src/db/schema.ts` as in design D5 and run `pnpm db:generate`; commit the SQL in `drizzle/` with it. Verify: `pnpm db:migrate` applies cleanly to an existing dev database.
- [x] 4.2 Add `src/lib/scan-limits.ts` (reserve, release, purge, and reading the two limit settings as in design D5). Verify: `src/lib/__tests__/scan-limits.integration.test.ts`, run against Postgres, covers both limits, two simultaneous reservations for the last slot, release, the 24-hour and month boundaries, purging, the per-user limit set to another number, `off` (with the monthly limit still enforced), and invalid values falling back to the defaults.

## 5. Server action

- [x] 5.1 Add the five `scan_*` codes to `src/lib/action-errors.ts` with copy in `src/content/en/expense.ts`, and let an `ActionError` carry values for its message (design D7). Verify: `src/lib/__tests__/action-errors.test.ts` passes with the new codes and shows the daily limit in force.
- [x] 5.2 Add `scanReceiptAction` to `src/lib/actions.ts` in the order shown in design D1, and set `experimental.serverActions.bodySizeLimit` to `"2mb"` in `next.config.ts`, after checking the option's name in the installed Next.js docs. Verify: `src/lib/__tests__/scan-receipt-action.integration.test.ts`, with the Azure client and the scan limits stubbed (4.2 tests the limits for real, and the monthly count is shared by every test file), shows that signed-out, unknown-tab, not-on-the-tab, and invalid-file requests never reach Azure, that an outage releases the scan, and that the currency comes from the tab.

## 6. Scan screen

- [x] 6.1 Change `src/lib/image-preprocess.ts` to return a color JPEG as in design D3, and update `src/lib/__tests__/image-preprocess.test.ts`. Verify: the tests pass, and a photo from a phone uploads at 1.5 MB or less with no GPS metadata.
- [x] 6.2 Switch `src/components/expense/scan-receipt.tsx` to `scanReceiptAction`: disclosure text before the button, progress without a percentage, and errors by code. Update the `scan` copy in `src/content/en/expense.ts`. Verify: in the running app, the disclosure shows before a photo is chosen, progress is announced to screen readers, and each error leaves "Enter manually" available.
- [x] 6.3 Fill the description and quantities in `src/components/expense/new-expense-flow.tsx`, through a pure `src/components/expense/draft-initial.ts` that the test can call, and open on the editor when scanning is off, using a `scanEnabled` prop from `src/app/(app)/e/[token]/expenses/new/page.tsx`, which also sets `maxDuration` (design D2). Update that route's `__tests__/page.test.ts` and `src/lib/__tests__/receipt-editor-flow.test.ts`. Verify: both tests pass, and with the Azure variables unset the page opens on manual entry.

## 7. Remove on-device scanning

- [x] 7.1 Delete `src/lib/receipt-parse.ts`, `src/lib/__tests__/receipt-parse.test.ts`, and `src/lib/__fixtures__/receipts/`, and remove `tesseract.js` from `package.json`, `pnpm-lock.yaml`, and the build allowlist in `pnpm-workspace.yaml`. Update the CDN comment in `next.config.ts`. Verify: a search of `src/` for `tesseract`, `jsdelivr`, and `receipt-parse` finds nothing outside the privacy copy that 8.1 replaces.
- [x] 7.2 Delete `openspec/changes/self-host-ocr-assets/`. Verify: `openspec list` no longer shows it.

## 8. Copy and docs

- [x] 8.1 Update `src/content/en/privacy.ts`: replace jsDelivr with Microsoft Azure, rewrite "Receipt scanning" (what is sent, deletion right after reading, Azure's 24-hour backstop), add that Tab records who scanned and when, and change the date. Verify: every claim matches designs D5 and D6, and the page renders signed out.
- [x] 8.2 Update `src/content/en/landing.ts`: reword the "Scan, don't type" card and remove the "Receipt photos never leave your device" row. Verify: the landing page and its comparison table look right on phone and desktop widths.
- [x] 8.3 Update `README.md` (feature table and stack) and `AGENTS.md` (the receipt files, the `receipt_scans` table, and `azure-receipt.ts` as the only file that calls Azure). Verify: neither file mentions Tesseract or on-device scanning.
- [x] 8.4 Rewrite the Purpose in `openspec/specs/receipt-scanning/spec.md`, which says the photo is never uploaded. Verify: `openspec validate --all` passes.

## 9. Final checks

- [x] 9.1 **(human)** Scan real receipts on a phone against the F0 resource. The two variables are already set in Vercel's Production environment. Touches no files. Verify: a scan fills in the editor, and the resource's metrics show the analyze and delete calls. Done on 2026-12-21 by the maintainer, who tested scanning and reports it looks good. The Azure metrics check was not recorded in writing.
- [x] 9.2 Run `pnpm lint:ox`, `pnpm lint:format`, `pnpm test` with `POSTGRES_URL` set so the integration tests run, and `pnpm build`. Touches no files. Verify: all four pass, and the PR's Testing Notes say the integration tests ran.

## Workflow follow-up

- Archive with `/opsx:archive` after the PR merges.
