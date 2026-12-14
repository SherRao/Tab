# frontend-component-system Specification

## Purpose

Defines how Tab's interface is composed: recurring UI patterns are defined once as shared primitives, feature screens compose domain components instead of inlining them, money rendering follows one formatting discipline, and structural refactors never change what users see or interact with.

## Requirements

### Requirement: Shared UI patterns are single-sourced

The system SHALL define each recurring UI pattern — error note, labeled field, section heading, empty state, watermark, money input, and participant chip toggle group — exactly once as a shared primitive, and every screen that presents one of these patterns SHALL compose the shared primitive rather than re-implementing its markup.

#### Scenario: Inline error on any form

- **WHEN** any page or form needs to surface an error message
- **THEN** it renders through the shared error-note primitive (page-level and form-level variants) instead of hand-written red banner markup

#### Scenario: Participant selection in two places

- **WHEN** more than one feature needs toggleable participant chips (line-item assignees, even-split picker)
- **THEN** both use the same chip toggle-group primitive, varying only size/selection props

#### Scenario: Repeated heading pattern

- **WHEN** a screen renders a mono-labeled ruled section heading
- **THEN** the heading comes from the shared section-heading primitive

### Requirement: Money formatting discipline

Every amount SHALL be formatted for display by one shared helper that takes the currency and shows its full symbol (`CA$17.74`, `$17.74` for USD, `¥1,774`). Turning minor units into editable strings, and parsing typed amounts, SHALL each go through one shared helper that also takes the currency. Percentages SHALL be parsed by their own helper, never by the money parser.

#### Scenario: Dashboard amounts

- **WHEN** balances, transfer amounts, grand total, or receipt line items render on the event dashboard
- **THEN** every amount is produced by the shared display formatter in the tab's currency

#### Scenario: Editor prefill

- **WHEN** the edit-expense form loads stored values into string inputs
- **THEN** values are produced by the shared minor-units-to-string helper with exactly the currency's number of decimals: 1234 reads "12.34" on a CAD tab and "1234" on a JPY tab

#### Scenario: Percent shares on a zero-decimal tab

- **WHEN** a user on a JPY tab enters a 12.5% total-level share
- **THEN** it is stored as 1250 basis points, the same as on a CAD tab

#### Scenario: Landing demo

- **WHEN** the landing page's ledger demo renders its sample amounts
- **THEN** they are formatted as US dollars through the same shared display formatter

### Requirement: Domain components live outside route files

Feature screens SHALL be data-fetching-and-composition files: reusable blocks specific to a domain (event dashboard sections, expense editing, people picking, auth forms, marketing sections) SHALL live in their domain folder under the shared components directory rather than being defined inline in route files.

#### Scenario: Event dashboard page slimming

- **WHEN** the event dashboard route is read
- **THEN** it contains queries, ledger computation, and composition of named components — no inline section component definitions

#### Scenario: Landing page decomposition

- **WHEN** the landing route is read
- **THEN** hero, receipt stack, feature list, how-it-works, header, and footer come from named marketing components

### Requirement: Refactors preserve rendered output

Structural refactors to components SHALL NOT alter DOM structure, class names, visible text content, routing, or interaction behavior of any existing screen; variation between usages of a shared primitive SHALL be carried by explicit props, not divergent copies of markup.

#### Scenario: Extraction parity

- **WHEN** a component is extracted from a page into a shared or domain location
- **THEN** the server-rendered HTML of affected routes is unchanged compared to before the extraction

#### Scenario: Server/client boundary respect

- **WHEN** a primitive has no interactivity of its own (error note, field, section heading, empty state, watermark)
- **THEN** it remains usable directly inside server components without becoming a client component

### Requirement: Existing capabilities unaffected

This restructuring SHALL NOT change the behavior specified by existing capabilities — tab creation, expense splitting, receipt scanning, participant management, and event deletion continue to satisfy their current specs without modification.

#### Scenario: Regression gates

- **WHEN** the test suite, lint, and production build run after the restructure
- **THEN** all pass without test changes beyond import-path updates caused by file moves

### Requirement: User-visible copy is single-sourced by locale and page

All user-visible static copy SHALL live in one content tree keyed by locale, with
the initial locale `en`, and SHALL be grouped by page and then by section inside
each page module. Components and routes SHALL render display text from those
modules instead of hardcoding it in markup, including headings, body copy,
labels, placeholders, buttons and pending states, empty states, confirmation
dialogs, badge and screen-reader text, and client-side validation and fallback
messages.

#### Scenario: Landing page copy

- **WHEN** a person edits the `en` landing module
- **THEN** the landing header, hero, receipt samples, features, ledger demo, comparison, how-it-works, and footer text change without editing any component

#### Scenario: App screen copy

- **WHEN** a screen under `/create`, `/tabs`, `/signin`, `/auth/signup`, or `/e/[token]` renders text
- **THEN** its page-specific copy comes from that page's content module, and phrases shared across screens come from the shared `common` module

#### Scenario: Repeated control labels

- **WHEN** two screens need the same control label such as cancel, save, delete, or a generic failure message
- **THEN** both render the same shared content entry instead of separate literals

### Requirement: Server-only copy stays out of client bundles

Email bodies, email subjects, page metadata, and any locale lookup that imports
every content module SHALL be usable only from server code. Client components
SHALL import only the specific page or shared section they render, so marketing,
email, and metadata copy is not shipped to the browser.

#### Scenario: Client component imports

- **WHEN** a module marked `"use client"` needs copy
- **THEN** it imports a single section module for the active locale and does not import the locale lookup or the email and metadata modules

#### Scenario: Email content

- **WHEN** a sign-in or invitation email is composed
- **THEN** its subject and body come from the server-only email content module and are never part of a client bundle

### Requirement: Copy values and plurals go through content helpers

Copy that includes names, counts, amounts, or other runtime values SHALL keep
placeholders in the content entry and fill them through shared helpers rather
than concatenating sentence fragments in components. Counted nouns SHALL use
one/other forms from content so a second locale does not require rewriting call
sites.

#### Scenario: Interpolated sentence

- **WHEN** a sentence includes a participant name, event name, amount, or count
- **THEN** the sentence template comes from content and the component fills its placeholders with the shared helper

#### Scenario: Pluralized count

- **WHEN** copy renders a count such as receipts, people, line items, or transfers
- **THEN** the singular and plural forms come from content and the component selects between them with the shared plural helper

### Requirement: Centralizing copy preserves rendered output

Moving copy into content SHALL NOT change visible text, page titles and
descriptions, email subject or body, URLs, form field names, DOM structure,
class names, routing, or interaction behavior. Event-page errors SHALL travel in
URLs as stable codes resolved against a whitelist, never as display text.

#### Scenario: Rendered parity

- **WHEN** the affected routes render after the change
- **THEN** their server-rendered HTML contains the same text as before, and metadata and email output are unchanged

#### Scenario: Error URL compatibility

- **WHEN** a redirect carries `?addError=`, `?claimError=`, or `?deleteError=`
- **THEN** the value is a stable code (e.g. `name_required`, `only_owner`) that maps to content text, and unknown values render no error
