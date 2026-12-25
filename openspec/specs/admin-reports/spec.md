# admin-reports Specification

## Purpose
Lets the operator see how Tab is used, and open any tab, from the private SherRao Admin panel, through a signed
machine API that no person reaches through Tab's own pages.

## Requirements

### Requirement: The admin API is a signed machine call

Every route under `/api/admin/v1/` SHALL act only when the server has an admin API secret, the request is signed
with one of them over its method, path, query, timestamp and body within five minutes of the server's clock, and the
server is not a preview. Signatures SHALL be compared in constant time. The routes SHALL NOT use a session, change
anything, be cached, or log or return a secret.

#### Scenario: No secret configured

- **GIVEN** the server has no admin API secret
- **WHEN** anything requests `/api/admin/v1/manifest`
- **THEN** it responds not found

#### Scenario: Unsigned or wrongly signed request

- **WHEN** a request has no signature, a signature made with another secret, or a signature for a different path or
  query
- **THEN** it responds unauthorized without saying why, and reads nothing

#### Scenario: Replayed request

- **WHEN** a correctly signed request arrives more than five minutes after its timestamp
- **THEN** it responds unauthorized

#### Scenario: Rotating the secret

- **GIVEN** the server is configured with an old and a new secret
- **WHEN** requests arrive signed with either
- **THEN** both are accepted

#### Scenario: Preview deployment

- **GIVEN** a preview deployment that has a secret
- **WHEN** a correctly signed request arrives
- **THEN** it refuses and reads nothing

#### Scenario: Signed-in browser

- **WHEN** a signed-in person's browser requests `/api/admin/v1/reports/tabs` with their session cookie and no
  signature
- **THEN** it responds unauthorized

### Requirement: The manifest declares reports and nothing to edit

`GET /api/admin/v1/manifest` SHALL answer contract version 1, the project name "Tab", the app's public origin, an
Overview report and an All tabs report, no sections, no flags, no upload kinds, uploads off, and saving disabled with
a reason saying Tab has no content to edit here.

#### Scenario: Reading the manifest

- **WHEN** the panel requests the manifest with a valid signature
- **THEN** it lists the reports `overview` and `tabs` with their titles and descriptions, and an empty list of
  sections

### Requirement: Overview report

`GET /api/admin/v1/reports/overview` SHALL answer figures and no table, counted at request time: accounts and tabs
(each with how many are new in 7 and 30 days), accounts active in 30 days (with an unexpired session), Google
connections, people on tabs by state (linked, invited, guest), receipts, payments, and this UTC month's receipt scans
against the cap in force. Counts SHALL use thousands separators. No name, email, money or link SHALL appear.

#### Scenario: Counting new accounts

- **GIVEN** 12 accounts, 3 created 2 days ago, 2 more created 20 days ago, and the rest 60 days ago
- **WHEN** the overview is requested
- **THEN** the accounts figure is "12" with "+3 in 7 days · +5 in 30 days"

#### Scenario: Active accounts

- **GIVEN** an account whose only session expired yesterday and one whose session is still valid
- **WHEN** the overview is requested
- **THEN** only the second counts as active

#### Scenario: Scan usage

- **GIVEN** a monthly cap of 500 and 42 scans recorded since the 1st of this month (UTC)
- **WHEN** the overview is requested
- **THEN** the scans figure is "42 of 500"

#### Scenario: Empty platform

- **WHEN** the overview is requested on a database with no accounts or tabs
- **THEN** every count is "0", receipt scans read "0 of <cap>", and the answer is still valid

### Requirement: All tabs report

`GET /api/admin/v1/reports/tabs` SHALL answer a figure with the number of tabs and a table of tabs, newest first
(ties by newest id): the tab's name linking to its event page on the app's public origin, created date, owner's
username (blank if the account is gone), people, receipts, and receipts total. No participant names, emails, receipts
or balances SHALL appear.

#### Scenario: Newest first with links

- **GIVEN** a tab "Ski trip" created yesterday and "Dinner" created today
- **WHEN** the first page is requested
- **THEN** "Dinner" is the first row, and its name links to `<app origin>/e/<its share token>`

#### Scenario: Owner account gone

- **GIVEN** a tab whose owner account no longer exists
- **WHEN** the report is requested
- **THEN** its row shows no owner and the rest of the row as usual

#### Scenario: Unknown report

- **WHEN** a signed request asks for `/api/admin/v1/reports/payments`
- **THEN** it responds not found

### Requirement: All tabs totals are in each tab's currency

A tab's total SHALL be the sum of its receipt totals in integer minor units of the tab's own currency, formatted for
that currency, with no conversion. A tab with no receipts SHALL show zero in its currency.

#### Scenario: Totals in each tab's currency

- **GIVEN** a CAD tab with receipts of 1,050 and 2,001 cents, and a JPY tab with one receipt of 3,000 yen
- **WHEN** the report is requested
- **THEN** the CAD tab's total is CA$30.51 and the JPY tab's total is ¥3,000, with no conversion or rounding

#### Scenario: Tab with no receipts

- **GIVEN** a CAD tab with no receipts
- **WHEN** the report is requested
- **THEN** its total is CA$0.00

### Requirement: All tabs is paged

The report SHALL take `limit` (default 20, at most 100) and `offset` (default 0), and `hasMore` SHALL say whether
another tab exists past the page. A `limit` or `offset` that isn't a whole number in range SHALL be refused as a bad
request.

#### Scenario: Paging

- **GIVEN** 45 tabs
- **WHEN** the report is requested with `limit=20&offset=40`
- **THEN** it answers the 5 oldest tabs and `hasMore` is false, and with `offset=20` it answers 20 tabs and `hasMore`
  is true

#### Scenario: Bad paging values

- **WHEN** the report is requested with `limit=-1` or `offset=abc`
- **THEN** it responds bad request
