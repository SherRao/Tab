# Tasks

## 1. Person colors

- [ ] 1.1 Replace `IDENTICON_PALETTE` in `src/lib/identicon.ts` with sixteen evenly spaced `fg` / `bg` / `text` entries, and in `src/lib/__tests__/identicon.test.ts` assert `text` is at least 4.5:1 on `bg`, `fg` at least 3:1 on `bg`, and that all sixteen are reachable. Verify: `pnpm test identicon` passes.
- [ ] 1.2 Add `pictureHue` in `src/lib/picture-color.ts` with `src/lib/__tests__/picture-color.test.ts` covering a solid color, a colorful subject on grey, transparent pixels, and an all-grey picture. Verify: `pnpm test picture-color` passes.
- [ ] 1.3 Add `src/lib/avatar-preset-hues.ts`, and a test that reads each `public/avatars/*.webp` with `sharp` (new dev dependency in `package.json`) and compares. Verify: the test passes, and fails when a hue is changed by hand.
- [ ] 1.4 Add `personColors` in `src/lib/person-colors.ts` with `src/lib/__tests__/person-colors.test.ts` covering closest color, a clash, neighbors held back until needed, eight people with no neighbors, guests going last, adding a person, and a seventeenth person. Verify: `pnpm test person-colors` passes.
- [ ] 1.5 Add optional `color` to the `initial` source in `src/lib/avatars.ts` and draw it in `src/components/ui/avatar.tsx`; set colors on `avatarOf` in `src/app/(app)/e/[token]/page.tsx`. Verify: avatar tests pass, and balances, claims, and settle-up show the same color per person.

## 2. Names on receipts

- [ ] 2.1 Add `src/components/ui/person-chip.tsx` and use it in `src/components/event/receipt-list.tsx`, passing participant ids and the color map from the event page. Update `src/app/__tests__/event-pages.test.ts` and cover separated names in `src/components/event/__tests__/event-markup.test.ts`. Verify: `pnpm test src/app src/components` passes.
- [ ] 2.2 Use `PersonChip` in `src/components/marketing/ledger-demo.tsx`. Verify: the demo's four people show four colors.
- [ ] 2.3 List `picture-color.ts`, `avatar-preset-hues.ts`, `person-colors.ts`, and `person-chip` in `AGENTS.md`. Verify: every file it names exists.

## 3. Bands

- [ ] 3.1 Fix the torn edge in `.receipt-edge::after` in `src/app/globals.css`. Verify: teeth point down from the card with no gap on cream.
- [ ] 3.2 In `src/app/globals.css`, base the ink tints on `--foreground` and add the `--band-*` tokens and `band` utility; describe both in `AGENTS.md`. Verify: pages without a band look unchanged.
- [ ] 3.3 Apply `band` to `src/components/layout/site-header.tsx`, the hero in `src/app/page.tsx`, `src/components/marketing/how-it-works.tsx`, and `src/components/event/event-header.tsx`. Verify at 1440px and 390px: no horizontal scroll, the account menu opens over the band, keyboard focus is visible, and text on the band has at least 4.5:1 contrast.

## 4. Checks

- [ ] 4.1 Look at `/`, `/tabs`, `/create`, `/account`, `/signin`, a tab (signed in and out), its settings, and the expense editor in Chrome, Safari, and Firefox. Verify: no unreadable text or broken layout.
- [ ] 4.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`. Verify: all pass.

## Workflow follow-up

- After the implementation PR merges, archive the change with `/opsx:archive`.
