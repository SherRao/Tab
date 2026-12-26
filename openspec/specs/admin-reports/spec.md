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
Overview report, an Accounts report and an All tabs report, no sections, no flags, no upload kinds, uploads off, and
saving disabled with a reason saying Tab has no content to edit here.

#### Scenario: Reading the manifest

- **WHEN** the panel requests the manifest with a valid signature
- **THEN** it lists the reports `overview`, `accounts` and `tabs` with their titles and descriptions, and an empty list
  of sections

### Requirement: Overview report

`GET /api/admin/v1/reports/overview` SHALL answer figures and no table, counted at request time: accounts and tabs
(each with how many are new in 7 and 30 days), active accounts (signed in on any device, meaning they have an
unexpired session), Google connections, people on tabs by state (linked, invited, guest), receipts, payments, and this
UTC month's receipt scans against the cap in force. The accounts figure SHALL name the `accounts` report and the tabs
figure the `tabs` report, so the panel can open them. Counts SHALL use thousands separators. No name, email, money or
URL SHALL appear.

#### Scenario: Counting new accounts

- **GIVEN** 12 accounts, 3 created 2 days ago, 2 more created 20 days ago, and the rest 60 days ago
- **WHEN** the overview is requested
- **THEN** the accounts figure is "12" with "+3 in 7 days · +5 in 30 days"

#### Scenario: Active accounts

- **GIVEN** an account whose only session expired yesterday and one whose session is still valid
- **WHEN** the overview is requested
- **THEN** only the second counts as active

#### Scenario: Figures that open a report

- **WHEN** the overview is requested
- **THEN** the accounts figure names `accounts`, the tabs figure names `tabs`, and no other figure names a report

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

### Requirement: Accounts report

`GET /api/admin/v1/reports/accounts` SHALL answer a figure with the number of accounts and a table of accounts, newest
first (ties by newest id): display name, username, email, joined date, whether the account is active (signed in on any
device), whether Google is connected, and how many tabs it owns or is linked to, each tab counted once.

#### Scenario: Newest first

- **GIVEN** an account created yesterday and one created today
- **WHEN** the first page is requested
- **THEN** today's account is the first row, with its display name, username, and email

#### Scenario: Active agrees with the overview

- **GIVEN** an account whose only session expired yesterday and one with a session that is still valid
- **WHEN** the report is requested
- **THEN** only the second reads "Yes" under Active

#### Scenario: Owned and joined tabs

- **GIVEN** an account that owns one tab it is also linked to, owns another it isn't on, and is linked to a third
- **WHEN** the report is requested
- **THEN** its tabs count is 3

### Requirement: Account emails appear only in the accounts report

No other admin API answer SHALL include an email. The accounts report SHALL NOT include the emails of invited people
who have no account, an account's Google email, or its payment handles.

#### Scenario: Invited person without an account

- **GIVEN** a tab with a person invited by email who has no account
- **WHEN** the accounts report is requested
- **THEN** that email doesn't appear and the person isn't counted

### Requirement: Accounts is paged

The accounts report SHALL take `limit` and `offset` with the same defaults, range, refusals, and `hasMore` meaning as
All tabs.

#### Scenario: Paging

- **GIVEN** 45 accounts
- **WHEN** the report is requested with `limit=20&offset=40`
- **THEN** it answers the 5 oldest accounts and `hasMore` is false

#### Scenario: Bad paging values

- **WHEN** the report is requested with `limit=0`
- **THEN** it responds bad request
