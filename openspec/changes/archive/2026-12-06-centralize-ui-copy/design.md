# Design

## Context

Tab is a Next.js 16 App Router app: server components by default, `"use client"`
only where state is needed. There is no i18n library, no locale routing, and no
runtime copy layer. Money is integer cents formatted through `src/lib/format.ts`.
The `frontend-component-system` spec already treats recurring UI structure as
single-sourced and requires structural refactors to preserve rendered output.

Two current constraints shape the approach:

- The event-page errors are both the display string and the wire value
  (`?addError=<message>`), and `resolveEventError` whitelists the literal text.
  That contract stays untouched in this change; a follow-up splits it into codes.
- Copy is not one category. Landing copy is large and static; app copy is
  interactive; email and metadata are server-only. They must not share a single
  import surface or email bodies will ship to browsers.

## Goals / Non-Goals

**Goals:**

- One content tree, one locale (`en`), grouped by page and then by section.
- Components render copy from named content entries; shared phrases have one home.
- Interpolated and pluralized copy keeps its template in content.
- Server-only copy is structurally separate and cannot leak into client bundles.
- Every string is byte-identical after the move; only its location changes.

**Non-Goals:**

- Locale routing, a language switcher, `Accept-Language` negotiation, or
  per-request locale selection. `en` is the only locale; the structure is ready
  for a second one.
- Translating server-action assertion messages (`"Payer is not a participant of
  this event"`, `"Description is too long"`). They are internal guardrails, not
  display copy.
- Changing the event-error URL format or whitelist. That is the deferred
  `centralize-event-error-codes` change.
- Adopting an i18n framework, ICU message syntax, or user-editable copy in the
  database.
- Locale-aware date and number formatting (the `"en-US"` date calls stay).

## Decisions

### Content tree layout: one module per page, sections nested inside

```
src/content/
  index.ts          # Locale type, DEFAULT_LOCALE, getContent (server/tests only)
  format.ts         # fill(template, vars), plural(count, {one, other})
  types.ts          # structured shapes: ComparisonRow, Feature, Step, SampleReceipt, DemoPerson, DemoExpense
  en/
    common.ts       # save/cancel/delete/edit, pending ellipsis, generic failure, status badges
    meta.ts         # root + per-page titles and descriptions (server-only)
    landing.ts      # header, hero, receiptStack, features, ledgerDemo, comparison, howItWorks, footer
    auth.ts         # signin page + form, signup page + form, error maps
    create.ts       # create page + create-tab-form + create-people input
    tabs.ts         # my-tabs page
    event.ts        # header, balances, breakdown, claims, receipts, payments, groups, warnings, actions, event errors
    expense.ts      # new/edit page chrome, scan, split selector, line items, total shares, group modal
    payment.ts      # payment editor
    people.ts       # add-someone, search chooser, account-search states
    email.ts        # sign-in and invitation subjects/bodies (server-only)
    index.ts        # assembles the en object; exports Content = typeof en
```

Page modules are nested objects named after their section, so a lookup reads
like the screen: `event.balances.claimRequest`, `landing.comparison.rows`.

Components deep-import the section they render:
`import { landing } from "@/content/en/landing"`. There is deliberately no
universal content barrel:

- An `en` barrel would pull the email module into any client component that
  imports it, shipping server-only copy to the browser.
- Deep imports keep the bundle scoped to the section, which matters for the
  client-rendered landing demo, expense editor, payment editor, and event panels.

Alternative considered: a single `src/content/en.ts`. Rejected because it forces
every client component to bundle every page’s copy and makes the email/metadata
boundary impossible to enforce.

### Locale boundary: `en` folder now, routing later

`src/content/index.ts` exports:

```ts
export const DEFAULT_LOCALE = "en" as const;
export type Locale = "en";
export function getContent(locale: Locale = DEFAULT_LOCALE): Content;
```

`getContent` imports `en/index.ts`, so it is server/test-only. Client components
never import it; they import their locale section directly. When a second locale
arrives, the locale will come from routing and components will receive the
section through props or a request-scoped accessor; the page/section keys do not
change. Alternative considered: accessor files (`src/content/landing.ts` that
re-export the active locale). Rejected as premature boilerplate while only one
locale exists; deep imports make the active locale visible in the diff.

### Copy shape: strings, templates, and plural records

- Plain display text is a `string`.
- Interpolated text keeps named placeholders: `"You get back {amount} from {count} {people}"`.
  Components fill them with `fill(template, { amount, count, people })`.
- Counted nouns use `{ one, other }` and `plural(count, forms)`; call sites never
  write `count === 1 ? "person" : "people"`.
- Complex multi-line email bodies are typed functions in `email.ts`
  (`signInEmail({ url, next })`, `invitationEmail({ eventName, verifyUrl, eventUrl })`)
  returning `{ subject, text }`. They are server-only and keep URL assembly in
  one place.
- Structured lists (features, steps, comparison rows, demo receipts, demo
  ledger entries) are typed arrays using interfaces from `types.ts`. The types
  preserve unions such as `ComparisonMark = "yes" | "partial" | "no"`; copy
  objects are not declared `as const`, so `typeof en` widens to `string` and a
  future locale can `satisfies Content` without literal-type conflicts.

Alternative considered: component functions inside content for every sentence
(e.g. `getBack(amount, count)`). Rejected because it hides the sentence from a
translator and makes placeholder validation harder; templates plus `plural` are
enough for the current copy.

### Event errors: move the display value, keep the wire value

`content/en/event.ts` gains an `errors` section with the same values currently in
`src/lib/event-errors.ts`. `event-errors.ts` keeps its current public shape:

```ts
export const EVENT_ERRORS = {
  accountNotFound: event.errors.accountNotFound,
  // ...
};
```

`actions.ts` and `participants.ts` continue to redirect with those values, and
`resolveEventError` keeps its whitelist. This satisfies “all display copy is in
content” without changing URLs or tests. The follow-up change replaces the prose
in the URL with stable codes and resolves codes to these entries.

### Server-only modules and the bundle guard

`content/en/email.ts` and `content/en/meta.ts` are imported only by
`src/lib/auth-actions.ts`, `src/lib/actions.ts`, `src/app/layout.tsx`, and page
files. The project does not currently depend on the `server-only` package, so the
boundary is enforced by a test that scans `"use client"` modules for imports of
`content/index`, `content/en/index`, `content/en/email`, and `content/en/meta`.
Alternative considered: add `server-only` and annotate the modules. Rejected to
avoid a new dependency for a single-locale app; the import-guard test is cheap
and catches the same mistake. If the app grows a second server-only consumer
surface, adding `server-only` is a small follow-up.

### Marketing sample data belongs to landing content

`SAMPLE_RECEIPTS`, the demo people, line items, tax/tip values, expense
descriptions, and the comparison table move into `landing.ts`, typed in
`types.ts`. Amounts stay integer cents where they feed the ledger; receipt-stack
display prices stay two-decimal strings as they are today. This is presentation
data, not domain data: the landing page is editable end to end from one module.
Alternative considered: leave demo data in components and move only prose.
Rejected because the user asked for all landing text in one place, and item names
and dates are user-visible copy.

### Metadata stays static and server-side

`content/en/meta.ts` exports plain objects: root title/description and one entry
per page. Pages keep `export const metadata: Metadata = meta.tabs` (or spread
where a page needs to extend it). `metadata` is a static object, so importing it
from a module is supported by the App Router. `lang="en"` on `<html>` stays.
Alternative considered: `generateMetadata` per page. Rejected because nothing is
dynamic today.

### Exact-text preservation

JSX collapses whitespace and decodes entities, so content strings must hold the
collapsed text and decoded characters:

- `Split the bill.<br />Keep the receipts<span>.</span>` becomes three entries
  (`line1`, `line2`, `accent`) with the markup left in the component.
- `&ldquo;…&rdquo;` becomes the actual `“` and `”` characters.
- `&apos;` becomes `'`.
- Inline markup inside a sentence (links, `<strong>`, `<span className="font-mono">`)
  stays in the component; only the surrounding text segments move to content.

This keeps the rendered HTML byte-identical rather than “visually the same.”

## Risks / Trade-offs

- **Missed or duplicated strings** → Migrate page by page, searching each
  component for JSX text and quoted literals before marking it done; finish with
  a repository-wide scan for remaining user-facing literals and a rendered-output
  review of the landing and sign-in pages.
- **Whitespace/entity drift** → Treat the move as byte-preserving, not
  “rewording”: copy is pasted from the rendered output where JSX collapses
  whitespace, and entity references are decoded in the string.
- **Server-only copy leaking into a client bundle** → Deep imports plus the
  `"use client"` import-guard test; no universal barrel.
- **Content shape drift when a locale is added** → `Content = typeof en` and a
  `satisfies Content` check per future locale; a content test validates every
  string is non-empty and every placeholder has a matching variable at its call
  site (the helper throws on a missing variable).
- **Event error values accidentally “cleaned up”** → Keep `EVENT_ERRORS` as the
  single projection of the content values and leave URL encoding and whitelist
  logic untouched; existing error tests act as the guard.
- **Large diff obscures a behavior change** → Land extraction in page-sized
  commits, each with the same rendered text; the final task runs the full test,
  lint, and build gates.

## Migration Plan

1. Add `src/content/` scaffolding: `types.ts`, `format.ts`, `index.ts`, and
   `en/common.ts`/`en/meta.ts` with only the entries needed by the first page.
2. Migrate landing (largest client surface) and run `npm test`, `npm run lint`,
   `npm run build`; confirm the landing page copy is unchanged.
3. Migrate auth, create, and tabs; then event, expense, payment, and people.
4. Move email bodies and metadata last, when every page has a content module.
5. Add the content and client-import guard tests, then run the full gates.

Rollback is a revert: there are no schema, data, or URL changes. The change is
safe to land incrementally because each page keeps its current text.
