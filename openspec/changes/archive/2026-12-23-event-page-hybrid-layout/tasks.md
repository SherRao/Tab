# Tasks

## 1. Your move

- [x] 1.1 Add `viewerTransfers` in `src/lib/viewer-transfers.ts` with `src/lib/__tests__/viewer-transfers.test.ts`: outgoing only, incoming only (334 and 333 cents from a 1000-cent three-way split), both ways, and none. Verify: `pnpm test viewer-transfers`.
- [x] 1.2 Move `PersonName` from `src/components/event/payments-panel.tsx` to `src/components/event/person-name.tsx`, markup unchanged. Verify: `pnpm test event-markup`.
- [x] 1.3 Add `src/components/payment/mark-as-paid-button.tsx`, which opens `PaymentEditor` prefilled for one transfer. Export the editor's props type from `payment-editor.tsx` so the page can build the shared props once. Verify: `pnpm build`.
- [x] 1.4 Give `SectionCard` (`src/components/ui/section-card.tsx`) an optional `id`, and pass `id="claims"` from `src/components/event/claim-requests.tsx`. Verify: `pnpm test event-markup` finds the id.
- [x] 1.5 Replace `src/components/event/viewer-summary.tsx` with `your-move.tsx`, following design decisions 6, 7, and 9. In `src/content/en/event.ts`, rename `viewerSummary` to `yourMove` and add the copy from decision 9. Use it in `page.tsx` where `ViewerSummary` was. Test every scenario in the viewer-summary delta, plus the claim line, the non-participant, and the anonymous viewer, in `src/components/event/__tests__/event-markup.test.ts`. Verify: `pnpm test event-markup`.

## 2. Tabs

- [x] 2.1 Add `parseEventView` in `src/lib/event-view.ts` with `src/lib/__tests__/event-view.test.ts`: each value, a missing value, and an unknown value. Verify: `pnpm test event-view`.
- [x] 2.2 Add `src/components/event/event-tabs.tsx`, following design decisions 1 to 5 and 9, with its labels and screen-reader text for the counts in `src/content/en/event.ts`. Test the default tab, `aria-current`, that only the selected section renders, and that zero counts are hidden; `event-markup.test.ts` mocks `next/navigation` and needs `useSearchParams` added. Verify: `pnpm test event-markup`.
- [x] 2.3 Remove `SectionCard` from `balance-list.tsx` and `payments-panel.tsx`, and pass both sections and Groups to `EventTabs` in `src/app/(app)/e/[token]/page.tsx`, with claim requests above it. Verify: each section matches `main` side by side, with no card inside a card.
- [x] 2.4 Arrange the page grid as in design decision 8. Verify: at 320px and 375px Your move is above the receipts and the tab row fits; at 1280px the right column has no gap beside a long receipt list, signed in or out.

## 3. Docs and final checks

- [x] 3.1 Update `AGENTS.md`: the `/e/[token]` description, the `event/` and `payment/` component lists, the `section-card` entry, and the two new `src/lib/` files. Verify: `grep viewer-summary AGENTS.md` finds nothing.
- [x] 3.2 In `openspec/changes/notifications/` (proposal, design, and tasks), link payments to `/e/{token}?view=settle` instead of `#payments`, and drop the `SectionCard` `id` work that 1.4 covers. Verify: `openspec validate notifications --strict`, and `grep -r "#payments"` there finds nothing.
- [x] 3.3 Check in the running app and list the results in the PR's Testing Notes:
  - Back, refresh, and opening a tab in a new browser tab; switching keeps the scroll position.
  - Marking as paid from Your move on each tab keeps the tab, and Back afterward shows the new balances.
  - Back with the payment editor open closes it, and the page still scrolls.
  - Creating a group and adding a person keep the right tab.
  - Transfers both ways, and a net of zero, with simplified payments off.
  - The claim line scrolls to the claim requests, and approving one works.
  - Claiming a guest after signing in opens the confirmation on Balances.
- [x] 3.4 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`. Verify: all pass.
