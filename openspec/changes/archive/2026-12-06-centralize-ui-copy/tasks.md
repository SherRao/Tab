# Tasks

## 1. Content scaffolding

- [x] 1.1 Create `src/content/types.ts`, `src/content/format.ts`, and `src/content/index.ts` with the `Locale` type, `DEFAULT_LOCALE`, `getContent`, and typed shapes for comparison rows, features, steps, sample receipts, demo people, and demo expenses; verify `npx tsc --noEmit` passes.
- [x] 1.2 Create `src/content/__tests__/format.test.ts` covering `fill` (multiple placeholders, numeric values, missing-variable failure) and `plural` (one/other); verify `npm test -- src/content/__tests__/format.test.ts` passes.
- [x] 1.3 Create `src/content/en/common.ts` with shared labels and fallbacks (`Cancel`, `Save`, `Delete`, `Edit`, `Close`, `…`, `Something went wrong.`) and verify it is imported by at least one component before the shared-UI group is marked done.

## 2. Landing page

- [x] 2.1 Add `src/content/en/landing.ts` with `header`, `hero`, and `footer` sections; update `landing-header.tsx`, `hero-section.tsx`, and `landing-footer.tsx`; verify the landing header, hero headline/body/CTA, and footer text are unchanged in the rendered page.
- [x] 2.2 Move the sample receipts into `landing.receiptStack` and update `receipt-stack.tsx`; verify the three sample receipts render with the same titles, dates, items, and totals.
- [x] 2.3 Move the feature list and how-it-works steps into `landing.features` and `landing.howItWorks` and update their components; verify `npm test` and the rendered sections show the same headings and body copy.
- [x] 2.4 Move the comparison columns, rows, notes, and mark labels into `landing.comparison` with `ComparisonRow[]`; keep glyphs and tones in the component; verify the table text and screen-reader labels are unchanged.
- [x] 2.5 Move the ledger demo narrative, chapters, number words, demo people, line items, tax/tip, and expense descriptions into `landing.ledgerDemo`; update the client component; verify the computed balances and transfers are unchanged and `npm test` passes.

## 3. Auth

- [x] 3.1 Move the sign-in page copy, form copy, pending/sent states, and the `ERRORS` map into `content/en/auth.ts`; update `src/app/signin/page.tsx` and `sign-in-form.tsx`; verify `/signin` renders identical text for the default, `?sent=1`, `?error=invalid`, and `?error=expired` states.
- [x] 3.2 Move the sign-up page copy, field labels/placeholders, and error map into `content/en/auth.ts`; update `src/app/auth/signup/page.tsx` and `sign-up-form.tsx`; verify the page and form text match the current output.

## 4. Create and tabs

- [x] 4.1 Move the create-page chrome, step labels, suggestions, placeholders, dynamic people-count sentence, and submit states into `content/en/create.ts`; update `create/page.tsx`, `create-tab-form.tsx`, and `create-event-people-input.tsx`; verify the two-step form renders the same text at 0, 1, and 2 added people.
- [x] 4.2 Move the my-tabs headings, empty state, link labels, and section headings into `content/en/tabs.ts`; update `tabs/page.tsx`; verify the owned and shared sections render the same text with and without events.

## 5. Event dashboard

- [x] 5.1 Move the event header copy (add expense, share strip, read-only notice, receipt count) and the site header labels into `content/en/event.ts` and `content/en/common.ts`; update `event-header.tsx`, `site-header.tsx`, and the group section intro in `e/[token]/page.tsx`; verify the header text and receipt-count pluralization are unchanged.
- [x] 5.2 Move balance labels, status badges, claim affordances, breakdown labels, and viewer summary sentences into `content/en/event.ts`; update `balance-list.tsx`, `balance-breakdown.tsx`, and `viewer-summary.tsx`; verify singular/plural branches for claims, people, and transfers.
- [x] 5.3 Move receipt-list copy, split-mode labels, empty state, edit/delete labels, and the delete confirmation into `content/en/event.ts`; update `receipt-list.tsx` and `delete-tab-button.tsx`; verify the confirmation text and receipt card text are unchanged.
- [x] 5.4 Move the unassigned-item warning template into `content/en/event.ts` and make `src/lib/warnings.ts` fill it; verify `npm test -- src/lib/__tests__/warnings.test.ts` passes with the same output strings.
- [x] 5.5 Move payments-panel and payment-editor copy (settle-up, mark as paid, record payment, history, edit/delete, field labels, validation and fallback errors) into `content/en/event.ts` and `content/en/payment.ts`; update `payments-panel.tsx` and `payment-editor.tsx`; verify the editor opens in free-form, mark-as-paid, edit, and no-participant states with identical text.
- [x] 5.6 Move group-manager copy and error fallbacks into `content/en/event.ts` and `content/en/expense.ts`; update `group-manager.tsx`; verify create, edit, and delete paths show the same labels.
- [x] 5.7 Move the event error display values into `content/en/event.ts` and make `src/lib/event-errors.ts` reference them while keeping the exported `EVENT_ERRORS` values, URL encoding, and whitelist behavior identical; verify `npm test -- src/lib/__tests__/event-errors.test.ts src/lib/__tests__/accounts-flow.integration.test.ts src/lib/__tests__/delete-event.integration.test.ts` passes unchanged.

## 6. Expense flow

- [x] 6.1 Move the new/edit receipt page chrome and back-link text into `content/en/expense.ts`; update the two expense route files; verify both pages render the same headings.
- [x] 6.2 Move scan-receipt copy, progress states, file errors, and the new-expense-flow scan notices into `content/en/expense.ts`; update `scan-receipt.tsx` and `new-expense-flow.tsx`; verify the choose, scanning, success, and unreadable states show identical text.
- [x] 6.3 Move the expense editor copy — field labels, placeholders, split-mode tiles, line-item controls, quantity assignment, share modal, totals/discrepancy warnings, validation and fallback errors, save/cancel states, and the footer note — into `content/en/expense.ts`; update `expense-editor.tsx`, `split-mode-selector.tsx`, `line-item-row.tsx`, `total-shares-panel.tsx`, `group-create-modal.tsx`, and `group-pill-row.tsx`; verify itemized and even modes render the same labels and warnings.

## 7. People

- [x] 7.1 Move add-someone placeholder/label, create-event people input copy and badges, search chooser choices/labels, and account-search loading/error text into `content/en/people.ts`; update `add-someone-control.tsx`, `create-event-people-input.tsx`, `search-chooser.tsx`, and `use-account-search.ts`; verify account, guest, invite, already-added, searching, and search-failed states show identical text.

## 8. Shared UI

- [x] 8.1 Move default labels and messages in `confirm-delete-button.tsx`, `copy-link-button.tsx`, and `empty-state.tsx` call sites into `content/en/common.ts` where they are fixed copy; keep genuinely reusable primitive props as props; verify the delete confirmation, copy/copied states, and empty-state actions render unchanged.
- [x] 8.2 Sweep `src/app/` and `src/components/` for remaining user-facing literals (JSX text, `placeholder`, `aria-label`, `title`, `confirm`, and fallback strings) and move any that were missed; verify the audit list is empty or every remaining literal is documented as non-copy (URL, class, key, or identifier).

## 9. Server-only copy

- [x] 9.1 Add `src/content/en/email.ts` with `signInEmail` and `invitationEmail` builders plus the invitation subject; update `src/lib/auth-actions.ts` and `src/lib/actions.ts`; add `src/content/__tests__/email.test.ts` verifying the exact subject and body text, and run it.
- [x] 9.2 Add `src/content/en/meta.ts` with the root title/description and each page title; update `src/app/layout.tsx` and every `page.tsx` metadata export; verify `npm run build` succeeds and the rendered `<title>` values are unchanged.

## 10. Guards and integration

- [x] 10.1 Add `src/content/__tests__/content.test.ts` verifying no `en` section contains an empty display string, placeholder braces are balanced, and plural records have both `one` and `other`; run it.
- [x] 10.2 Add a guard test that reads every `"use client"` source file and fails on imports of `@/content`, `@/content/en`, `@/content/en/index`, `@/content/en/email`, or `@/content/en/meta`; run it and confirm it passes.
- [x] 10.3 Update `AGENTS.md` architecture/conventions with the content tree, the page/section rule, and the server-only import boundary; verify the guidance matches the implemented paths.
- [x] 10.4 Run `npm test`, `npm run lint`, and `npm run build`; verify all pass and the event-error tests still assert the unchanged URL values.

## Workflow follow-up

- Archive the change after review and merge.
- Open a follow-up change, `centralize-event-error-codes`, to replace prose in `?addError=` / `?claimError=` / `?deleteError=` with stable codes and resolve display text from `content/en/event.ts`.
