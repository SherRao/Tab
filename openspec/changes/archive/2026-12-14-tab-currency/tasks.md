# Tasks

## 1. Currency list and schema

- [x] 1.1 Add `src/lib/currency.ts` (`CURRENCIES`, `CurrencyCode`, `DEFAULT_CURRENCY`, `isCurrencyCode`, memoized `currencyDecimals`, `canChangeCurrency`) and `src/lib/__tests__/currency.test.ts` pinning the decimals for every curated code (JPY and KRW 0, the rest 2), exact-match validation ("usd", "USD ", "XYZ" rejected), and every `canChangeCurrency` case (same decimals with or without money, different decimals with and without money). Verify: `pnpm test currency` passes.
- [x] 1.2 Add `currencies` labels (sentence case, one per code) and the `"{name} ({code})"` option template to `src/content/en/common.ts`, plus a test in `src/content/__tests__/content.test.ts` that the label keys equal `CURRENCIES`. Verify: `pnpm test content` passes.
- [x] 1.3 Add `currency` (`text NOT NULL DEFAULT 'CAD'`) to `events` and `users` in `src/db/schema.ts`, run `pnpm db:generate`, and commit the generated SQL in `drizzle/` with it. Verify: the SQL is two `ADD COLUMN "currency" text DEFAULT 'CAD' NOT NULL` statements, and `pnpm db:migrate` against a database with existing rows leaves every event and user with `CAD`.

## 2. Currency-aware money helpers and every call site

These land in one commit: changing the helper signatures breaks every caller until they're all updated.

- [x] 2.1 In `src/lib/format.ts`, make `formatCents`, `toFixedMoney`, and `toCents` take a required `currency`, replace `CURRENCY_SYMBOL` with `currencySymbol(currency)`, add `toBasisPoints`, and parse with string math (no float multiply), per design §2. Update the doc comments to define "cents" as the minor unit. Verify: new `src/lib/__tests__/format.test.ts` asserts exact values: `formatCents(123450, "CAD")` → `CA$1,234.50`, `"USD"` → `$1,234.50`, `formatCents(1235, "JPY")` → `¥1,235`; `toCents("12.345","CAD")` → 1235; `toCents("1,200","JPY")` → 1200; `toCents("1200.6","JPY")` → 1201; `toFixedMoney(1234,"JPY")` → `"1234"`; `toFixedMoney(5,"CAD")` → `"0.05"`; negative values and unparseable input (NaN); `toBasisPoints("12.5")` → 1250.
- [x] 2.2 Pass `currency` from `event.currency` through the event page and its money components: `src/app/(app)/e/[token]/page.tsx`, `components/event/` (`event-header`, `viewer-summary`, `balance-list`, `balance-breakdown`, `payments-panel`, `receipt-list`). Verify: `pnpm build` type-checks, and a CAD tab in the running app shows `CA$` on every amount.
- [x] 2.3 Pass `currency` into the editors: `src/app/(app)/e/[token]/expenses/new` and `[id]/edit/page.tsx`, `components/expense/` (`new-expense-flow`, `expense-editor`, `line-item-row`, `total-shares-panel`), `components/payment/payment-editor.tsx`, and the payment entry point in `payments-panel`. Switch the percent parsing in `total-shares-panel.tsx` to `toBasisPoints`. Verify: `pnpm build` passes; `src/lib/__tests__/receipt-editor-flow.test.ts` still passes; on a JPY tab (set in the database) an itemized ¥1,000 split equally three ways saves and shows ¥334 / ¥333 / ¥333, and a 12.5% total-level share still saves as 1250 basis points.
- [x] 2.4 Make `components/ui/money-input.tsx` take `currency` (symbol, padding by symbol width, `symbolAt` instead of `dollarAt`, placeholder, `inputMode` "numeric" when there are no decimals), and set `formatCents(…, "USD")` explicitly in `components/marketing/ledger-demo.tsx`. Verify: in the running app, `CA$`, `$`, and `¥` inputs don't overlap their typed text; the landing demo still reads `$`.
- [x] 2.5 Pass the tab currency to `NewExpenseFlow` so it opens straight to the editor, with no scan control, when the currency doesn't have two decimals (design §9). Verify: the new-expense page on a JPY tab shows no "Scan receipt", and on a CAD tab it does. (Superseded: #235 removes this gate.)

## 3. Choosing a currency at creation

- [x] 3.1 Add `currency` to `getSessionUser`'s select and `SessionUser` in `src/lib/auth.ts`. Verify: `pnpm build` passes; a new signup's session user has `CAD`.
- [x] 3.2 Add the currency picker to the name step of `src/components/create-tab-form.tsx` (pre-selected from the user's default, kept across Back, sent as a hidden `currency` on the people step) with `src/app/(app)/create/page.tsx` passing the default, and its label and the `currency` error in `src/content/en/create.ts`. Verify: the colocated create-form test covers pre-selection and Back keeping the choice.
- [x] 3.3 Validate `currency` in `createEventAction` (`/create?error=currency`) and store it via `createEventRecord` in `src/lib/actions.ts`. Verify: an integration test in `src/lib/__tests__/` creates a JPY tab and checks it reads back JPY, and a forged "XYZ" creates nothing; run against a local database.

## 4. Changing a tab's currency in settings

- [x] 4.1 Add `eventHasMoney(eventId)` to `src/lib/queries.ts`. Verify: integration test: false for a new tab, true after an expense, true after only a payment.
- [x] 4.2 In `updateEventSettingsAction` (`src/lib/actions.ts`), validate the code (`?error=currency`) and save it, using the single conditional update from design §5 when the decimals differ (`?error=currency_decimals` when refused). Verify: extend `src/lib/__tests__/event-settings.integration.test.ts`: CAD→EUR with an expense keeps the amount (1774 stays 1774); CAD→JPY on an empty tab saves; CAD→JPY with an expense or a payment leaves name, date, currency, and simplified payments all unchanged; "XYZ" is rejected; a non-owner's currency change is ignored.
- [x] 4.3 Make the currency select in `components/event/event-settings-form.tsx` a working, named field showing the current currency, with options of different decimals disabled (plus a hint) when the tab has money, and the settings page passing `currency` and `hasMoney`. Move its copy and the two new error messages in `src/content/en/event.ts`, and drop currency from the planned/disabled group. Verify: in the running app the owner changes CAD→USD and the event page shows `$`; JPY is disabled on a tab with an expense.

## 5. Account default currency

- [x] 5.1 Add `updateDefaultCurrency(userId, code)` to `src/lib/account.ts` and `updateDefaultCurrencyAction` to `src/lib/account-actions.ts` (session user only, `?saved=currency`, `?error=currency_invalid`). Verify: extend `src/lib/__tests__/account.integration.test.ts`: saving EUR changes only that user's currency, leaves display name, username, and picture unchanged, and "XYZ" is rejected.
- [x] 5.2 Turn the currency row of `components/account/preferences-card.tsx` into its own form with a save button, fed the user's currency from `src/app/(app)/account/page.tsx`; keep the other rows disabled. Update `src/content/en/account.ts` (remove the "coming later" option text, add the saved and error messages). Verify: in the running app, saving EUR shows the saved notice and pre-selects EUR on `/create`, and existing tabs keep their currencies.

## 6. Docs and final checks

- [x] 6.1 Update `AGENTS.md`: `src/lib/currency.ts` in Architecture, `currency` on `users` and `events` in the schema notes, the money convention ("integer minor units of the tab's currency; every helper takes the currency"), and the now-working settings and account controls. Verify: no remaining mention of `CURRENCY_SYMBOL` or USD-only formatting (`grep -n "CURRENCY_SYMBOL\|USD" AGENTS.md`).
- [x] 6.2 Run `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test` against a local database so the integration tests run, and record it in the PR's Testing Notes. Verify: all tests pass, none skipped for a missing database.
- [x] 6.3 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`. Verify: all four pass.

## Workflow follow-up

- Close issue #202 when the implementation PR merges.
- Archive the change with `/opsx:archive tab-currency` after it ships.
