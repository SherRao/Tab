# Proposal

## Why

Every user-visible string in Tab is written inline in the component or route that
renders it, spread across roughly 35 files. Changing a headline, a button label,
an error fallback, or the wording of an email means finding every occurrence by
hand, and adding a second language is impossible without touching each component.
Copy also drifts in tone because shared phrases (`"Cancel"`, `"Something went
wrong."`, `"Settle up"`) are retyped in several places.

## What Changes

- Add a single content tree at `src/content/`, with one locale folder (`en`) and
  one module per page, grouped by page and then by section inside each module:
  `landing`, `auth`, `create`, `tabs`, `event`, `expense`, `payment`, `people`,
  plus shared `common`, server-only `email`, and `meta`.
- Move all static UI copy out of components: headings, body copy, labels,
  placeholders, button and pending-state text, empty states, confirmation
  dialogs, badge labels, screen-reader labels, and client-side validation and
  fallback messages.
- Move marketing sample data (sample receipts, demo people and line items,
  comparison rows, feature and step lists) into the landing content module so
  the whole landing page is editable in one place.
- Move page titles and descriptions (`metadata`) into `content/en/meta.ts`.
- Move sign-in and invitation email subjects/bodies into `content/en/email.ts`,
  including their interpolation values.
- Add small presentation helpers for `{placeholder}` interpolation and
  one/other pluralization; no i18n framework or runtime locale switching.
- Keep the locale boundary explicit: components import the active locale’s
  section directly (`@/content/en/<section>`), while `src/content/index.ts`
  exposes the `Locale` type and a `getContent` lookup for locale-aware,
  server-only code and tests.
- Event-page error messages move into `content/en/event.ts` as display copy, but
  their transport does not change in this change: URLs still carry the same
  prose (`?addError=Account%20not%20found`) and `resolveEventError` keeps the
  same whitelist. Splitting those strings into stable error codes is a follow-up
  change (`centralize-event-error-codes`), because it changes URLs and tests.
- Server-side thrown assertion messages in `src/lib/actions.ts`,
  `src/lib/participants.ts`, and `src/lib/image-preprocess.ts` stay where they
  are. They are internal guardrails (masked in production when thrown from a
  Server Action), not display copy; `ParticipantError` continues to reference
  the event error values.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `frontend-component-system`: adds a requirement that user-visible copy is
  single-sourced by locale and page/section, with server-only copy kept out of
  client bundles, and that centralizing copy preserves the rendered output.

## Impact

### Code Changes

- New `src/content/` tree: `index.ts` (locale type and lookup), `format.ts`
  (interpolation and plural helpers), `types.ts` (structured content shapes),
  and `en/` modules for `common`, `meta`, `landing`, `auth`, `create`, `tabs`,
  `event`, `expense`, `payment`, `people`, and `email`.
- Marketing: `src/components/marketing/*.tsx` (header, hero, receipt stack,
  features, ledger demo, comparison, how it works, footer) and
  `src/app/page.tsx`.
- Auth: `src/app/signin/page.tsx`, `src/app/auth/signup/page.tsx`,
  `src/components/auth/sign-in-form.tsx`, `sign-up-form.tsx`.
- Create and tabs: `src/app/(app)/create/page.tsx`,
  `src/app/(app)/tabs/page.tsx`, `src/components/create-tab-form.tsx`,
  `src/components/people/create-event-people-input.tsx`.
- Event dashboard: `src/app/(app)/e/[token]/page.tsx`,
  `src/components/event/*.tsx`, `src/components/people/add-someone-control.tsx`,
  `src/components/people/search-chooser.tsx`,
  `src/components/people/use-account-search.ts`, `src/lib/warnings.ts`,
  `src/lib/event-errors.ts`, `src/components/layout/site-header.tsx`.
- Expense and payment: `src/app/(app)/e/[token]/expenses/new/page.tsx`,
  `.../[id]/edit/page.tsx`, `src/components/expense/*.tsx`,
  `src/components/payment/payment-editor.tsx`,
  `src/components/event/payments-panel.tsx`.
- Shared UI: `src/components/ui/*.tsx` where default labels live
  (`confirm-delete-button`, `copy-link-button`, `chip-toggle-group`,
  `money-input`), plus a new `ui/fill.tsx` that renders a template whose slots
  hold markup (bold names, mono amounts).
- Ledger display labels: `src/lib/ledger.ts` builds the balance-breakdown split
  labels (`By items`, `As a total · Equal|Custom`) and the `Split` fallback row
  name; these read from content with unchanged values and no API change.
- Server-only copy: `src/lib/auth-actions.ts` (sign-in email body),
  `src/lib/actions.ts` (invitation email body), `src/app/layout.tsx` and page
  metadata exports.
- Tests: existing integration tests assert some rendered and redirected text
  (`event-errors.test.ts`, `accounts-flow.integration.test.ts`,
  `delete-event.integration.test.ts`); values stay identical, so assertions
  should not change. Add a content test for non-empty strings and placeholder
  shape, plus a guard that client components do not import `content/locale` or
  the server-only `email`/`meta` modules.

### Compatibility

No user-visible behavior change. Rendered HTML, URLs, form field names, email
content, and interaction behavior stay identical; only where the strings live
changes. Marketing sample data moves modules but keeps the same values.
