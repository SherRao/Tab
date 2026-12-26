## MODIFIED Requirements

### Requirement: The manifest declares reports and nothing to edit

`GET /api/admin/v1/manifest` SHALL answer contract version 1, the project name "Tab", the app's public origin, an
Overview report, an Accounts report and an All tabs report, no sections, no flags, no upload kinds, uploads off, and
saving disabled with a reason saying Tab has no content to edit here.

#### Scenario: Reading the manifest

- **WHEN** the panel requests the manifest with a valid signature
- **THEN** it lists the reports `overview`, `accounts` and `tabs` with their titles and descriptions, and an empty list
  of sections

## ADDED Requirements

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
