# Spec Delta

## ADDED Requirements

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
class names, routing, or interaction behavior. Event-page error messages SHALL
keep their existing URL transport and whitelist behavior during this change.

#### Scenario: Rendered parity

- **WHEN** the affected routes render after the change
- **THEN** their server-rendered HTML contains the same text as before, and metadata and email output are unchanged

#### Scenario: Error URL compatibility

- **WHEN** a redirect carries `?addError=`, `?claimError=`, or `?deleteError=`
- **THEN** the value, encoding, and whitelist resolution behave exactly as before
