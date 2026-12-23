# currency Specification

## Purpose
Lets each tab keep its money in one currency chosen from a curated list,
with a per-account default for new tabs, while every amount stays an
integer in that currency's minor unit and is never converted.

## Requirements

### Requirement: Supported currencies

The system SHALL offer a fixed, curated list of currencies, each identified by its ISO 4217 code and labelled with its English name and code (for example "Canadian dollar (CAD)"). A tab's currency and an account's default SHALL always be one of these. The list SHALL include at least CAD, USD, EUR, GBP, and JPY.

#### Scenario: Picker lists the curated currencies

- **WHEN** a user opens any currency picker
- **THEN** it offers exactly the curated currencies, each labelled with its name and code

#### Scenario: Unknown code is rejected

- **WHEN** a request sets a tab's currency or an account's default to a code outside the list, such as "XYZ" or "usd "
- **THEN** the request is rejected and the stored currency is unchanged

### Requirement: Amounts are integers in the currency's minor unit

Every stored amount SHALL be an integer count of the tab's currency's minor unit. The number of decimals of a currency SHALL follow ISO 4217: 2 for CAD and USD (cents), 0 for JPY. Amounts SHALL never be converted between currencies.

#### Scenario: Two-decimal currency

- **WHEN** a user enters 12.34 on a CAD tab
- **THEN** 1234 is stored

#### Scenario: Zero-decimal currency

- **WHEN** a user enters 1,200 on a JPY tab
- **THEN** 1200 is stored

#### Scenario: Extra decimals round to the minor unit

- **WHEN** a user enters 12.345 on a CAD tab, or 1200.6 on a JPY tab
- **THEN** 1235 and 1201 are stored, rounded half up to the nearest minor unit

#### Scenario: Splitting remainder in a zero-decimal currency

- **WHEN** a ¥1,000 expense on a JPY tab is split equally between Alice, Bob, and Carol, listed in that order
- **THEN** Alice consumes 334 and Bob and Carol 333 each, summing to exactly 1000, the same rounding rule as cents (see `balances`)

### Requirement: Amounts show the tab's currency

Every amount on a tab, including its pages, editors, and money inputs, SHALL be shown in the tab's currency with that currency's full symbol, its number of decimals, and thousands separators. A symbol shared by several currencies SHALL carry its country prefix (CA$ for CAD, $ for USD).

#### Scenario: CAD tab

- **WHEN** a CAD tab shows an amount of 123450
- **THEN** it reads CA$1,234.50

#### Scenario: USD tab

- **WHEN** a USD tab shows an amount of 123450
- **THEN** it reads $1,234.50

#### Scenario: JPY tab

- **WHEN** a JPY tab shows an amount of 1235
- **THEN** it reads ¥1,235, and its money inputs show ¥ and accept whole numbers

### Requirement: Account default currency

Each account SHALL have a default currency, CAD unless the user changes it. Only the signed-in user SHALL change their own default, from the account page. The default SHALL only pre-fill new tabs; changing it SHALL leave existing tabs unchanged.

#### Scenario: New account

- **WHEN** a user finishes signing up
- **THEN** their default currency is CAD

#### Scenario: Change the default

- **WHEN** a user sets their default currency to EUR on the account page and saves
- **THEN** the account page shows EUR as the default, the next tab they create starts with EUR selected, and their existing tabs keep their currencies

### Requirement: Changing a tab's currency

The owner SHALL be able to change a tab's currency at any time to one with the same number of decimals; stored amounts SHALL keep their values. A change to a currency with a different number of decimals SHALL be allowed only while the tab has no expenses and no payments. Stored amounts SHALL never be rewritten.

#### Scenario: Same decimals with money

- **WHEN** the owner changes a tab with a 123450 expense from CAD to EUR
- **THEN** the currency is saved and the expense reads €1,234.50

#### Scenario: Different decimals on an empty tab

- **WHEN** the owner changes a tab with no expenses and no payments from CAD to JPY
- **THEN** the currency is saved

#### Scenario: Different decimals with money

- **WHEN** the owner tries to change a tab that has at least one expense or payment from CAD to JPY
- **THEN** the tab is unchanged and the settings page shows an error explaining that the currency can only change to one with the same decimals once the tab has expenses or payments

### Requirement: Existing data moves to CAD

When currencies are introduced, every existing tab and every existing account SHALL get CAD, and stored amounts SHALL keep their values.

#### Scenario: Tab created before currencies

- **WHEN** a tab from before this change, with a 1774 expense, is viewed after the change
- **THEN** its currency is CAD and the expense reads CA$17.74
