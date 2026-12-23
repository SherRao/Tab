# Spec Delta

## ADDED Requirements

### Requirement: Rounding stays fair across a tab

When an amount does not divide into whole cents, each person SHALL get their exact share rounded down or up, and the spare cents SHALL go to those whose rounded shares so far are furthest below their exact shares across the tab. Ties SHALL go to whoever is listed first on the tab. Receipts SHALL be counted in the order they were entered.

#### Scenario: Spare cents do not pile up across receipts

- **WHEN** Alice, Bob, and Carol, listed in that order, have equal "As a total" receipts of 10000 and 12406 cents, entered in that order
- **THEN** they consume 7469, 7469, and 7468 cents

#### Scenario: Line items and tax on one receipt

- **WHEN** an itemized receipt has one 1000-cent item shared by Alice, Bob, and Carol and 100 cents of tax
- **THEN** they consume 367, 367, and 366 cents

#### Scenario: A discount gap

- **WHEN** an itemized receipt has lines of 100 cents (Alice), 100 (Bob), and 200 (Carol) and a total of 299
- **THEN** they consume 75, 75, and 149 cents

#### Scenario: Editing keeps a receipt's place

- **WHEN** the first of two receipts is edited without changing its amounts or who shares it
- **THEN** every person consumes the same cents as before

#### Scenario: A single split is unchanged

- **WHEN** a tab's only receipt is 1000 cents split equally among Alice, Bob, and Carol
- **THEN** they consume 334, 333, and 333 cents

### Requirement: Every view uses the same rounding

Balances, each person's breakdown, who bears costs no line accounts for, the tab list, and both settlement modes SHALL assign the same cents.

#### Scenario: Breakdown and direct settlement agree with balances

- **WHEN** a tab has several receipts with spare cents
- **THEN** each person's breakdown lines, tax, tip, and other shares sum to what they consumed, and their direct transfers sum to their net balance
