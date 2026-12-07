# Tab — agent guide

Tab is a shared expense tracker ("split expenses, not friendships"): events are
created via a link with a token (`/e/[token]`), participants add itemized
receipts, and the ledger nets everything out to the fewest transfers.

## Commands

- `npm run dev` — dev server (port 3000)
- `npm run build` / `npm start` — production build and serve
- `npm test` — vitest (all tests)
- `npm run lint` — eslint
- `npm run db:generate` — regenerate drizzle migrations after schema changes
- `npm run db:migrate` — apply migrations to PostgreSQL (`POSTGRES_URL`)

## Architecture

- `src/app/` — App Router pages: `/` (landing + create event),
  `/e/[token]` (event dashboard: balances, settle-up, receipts),
  `/e/[token]/expenses/new` and `/[id]/edit` (expense editor).
- `src/lib/ledger.ts` — core money math: `computeNetBalances`,
  `simplifyDebts`. All amounts are integer **cents**; never use floats.
- `src/lib/queries.ts` — read queries; `src/lib/actions.ts` — server actions
  (create event, add participant, save/update/delete expense).
- `src/db/schema.ts` — drizzle schema (events, participants, expenses,
  line_items, line_item_shares, payments). PostgreSQL via postgres.js.
- `src/lib/receipt-parse.ts` + `src/lib/image-preprocess.ts` — on-device
  receipt OCR (tesseract.js, client-side only).
- `src/components/` — UI lives here, not in route files; pages fetch data and
  compose. Folders:
  - `ui/` — shared primitives used across domains (`error-note`, `field`,
    `section-heading`, `empty-state`, `watermark`, `money-input`,
    `chip-toggle-group`, `copy-link-button`, `reveal`, `fill`, `release-tag`). If
    a pattern repeats,
    it goes here.
  - `event/` — dashboard sections (`event-header`, `balance-list`,
    `claim-requests`, `payments-panel` (settle-up suggestions + record-payment
    entry point + payment history), `receipt-list`, `unassigned-warnings`,
    `delete-tab-button`).
  - `payment/` — `payment-editor` (client component driving create/edit/delete
    against `createPaymentAction` etc.). Payment writes are payer-only: a
    signed-in viewer whose user is linked to a participant on the event.
  - `expense/` — `expense-editor.tsx` (the shared new/edit expense form, client
    component; exports `EditorItem`/`EditorParticipant`) plus
    `split-mode-selector`, `split-mode-label` (shared "By items" / "As a total
    · Equal" label), `line-item-row`, `new-expense-flow` (wraps the editor
    with the scan step), `scan-receipt`.
  - `people/` — account-search hook, `search-chooser`, and the two add-people
    controls (create-event input, event-page control).
  - `auth/` — `sign-in-form`, `sign-up-form`. `marketing/` — landing blocks.
    `layout/` — `site-header`, `site-footer` (live release tag via
    `src/lib/release.ts`, read from `package.json`).
- `src/lib/format.ts` — the only money formatters: `formatCents` (display),
  `toFixedMoney` / `toCents` (editor strings / parsing), `CURRENCY_SYMBOL`.
  `src/lib/motion.ts` — `delayStyle` for rise-in animations.
- `src/content/` — all user-visible copy. `en/` holds one module per page
  (`landing`, `auth`, `create`, `tabs`, `event`, `expense`, `payment`,
  `people`) plus shared `common`, and server-only `email` and `meta`. Inside a
  module, copy is nested by section in render order (`event.balances.claim`,
  `landing.comparison.rows`). `format.ts` has `fill` (`{placeholder}`
  templates), `plural`/`fillPlural` (`{ one, other }` records), and
  `fillParts`; `ui/fill.tsx` renders a template whose slots hold markup.
  There is no barrel or locale lookup; import sections directly.

## Conventions

- Money is always integer cents end-to-end; display formatting goes through
  `formatCents` from `src/lib/format.ts`, editor string state through
  `toFixedMoney`/`toCents`.
- Design system lives in `src/app/globals.css`: paper/ink tokens
  (`--background`, `--paper`, `--accent`), and utilities `receipt-card`,
  `receipt-edge`, `receipt-lined`, `label-mono`, `leader-dots`, `paper-card`,
  `input-ink`, `btn-ink`, `btn-ghost`. Use these instead of one-off styles;
  Tailwind v4 `@theme inline` maps them to `bg-paper`, `text-accent`, etc.
- Server components by default; `"use client"` only where state is needed.
- Copy is never hardcoded in components or routes. Add it to the page's
  `src/content/en/<page>.ts` module under the section that renders it, or to
  `common.ts` when two screens share the same label (cancel, save, sign in,
  generic failure). Interpolate with `fill`/`<Fill>` and pluralize with
  `{ one, other }` + `fillPlural`; never build sentences from fragments or
  `count === 1 ? … : …`. Glyphs (`→`, `✓`, `×`), punctuation separators, URLs,
  class names, and server-side assertion messages in `src/lib/actions.ts` are
  not copy. Event-page errors travel in URLs as stable codes
  (`?addError=name_required`), mapped to `content/en/event.ts` text in
  `src/lib/event-errors.ts`; build those URLs with `eventErrorPath`.
- Keep copy out of `src/lib/`: domain code (ledger, warnings) returns data and
  components format it. Sample data (the landing ledger demo) is not copy and
  lives with its component.
- Import content by section (`import { event } from "@/content/en/event"`).
  `"use client"` modules must never import the server-only
  `@/content/en/email` / `@/content/en/meta` — enforced by
  `src/content/__tests__/client-imports.test.ts`.
- Event access is the share token — there is no auth for viewing or for expense
  writes. The one exception is payment records: `createPaymentAction`,
  `updatePaymentAction`, and `deletePaymentAction` require a signed-in viewer
  whose user is linked to a participant on the event, and derive the "from"
  side from the session (never the client). Don't broaden this pattern to
  other endpoints without a similar rationale.

## Testing

`npm test` covers the ledger math (`src/lib/__tests__/`) including a full
flow integration test. Run it before committing anything that touches money
logic.

## Commits

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org)
and are checked by commitlint in CI (`commitlint.config.mjs`). Allowed types:
`feat`, `fix`, `perf`, `refactor`, `docs`, `style`, `test`, `build`, `ci`,
`chore`. Scopes are optional (`fix(ledger): ...`); headers max 100 characters.
`fix` bumps the patch version, `feat` the minor, and `feat!:` /
`BREAKING CHANGE` the major (release-please).

## Pull requests

Always fill in the PR body from `.github/pull_request_template.md` — every
required section (Purpose, Expected Results, Additional Considerations /
Accessibility, Testing Notes, Console Noise, Security Impact, Privacy Impact).
Tick the not-applicable checkboxes rather than deleting the section. Pass the
completed template as the `--body` when running `gh pr create`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
