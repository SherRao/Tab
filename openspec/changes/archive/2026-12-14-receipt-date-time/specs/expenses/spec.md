# Spec Delta

## ADDED Requirements

### Requirement: Optional purchase date and time

The system SHALL let a signed-in link holder give an expense an optional calendar date and, once a date is set, an optional time of day, when creating or editing it. Both SHALL start blank on a new expense, including one drafted from a scan. They SHALL be stored separately from the time the expense was entered, which editing SHALL NOT change.

#### Scenario: Date and time

- **WHEN** a link holder saves a receipt dated July 4, 2026 at 19:42
- **THEN** both are stored, and reopening the receipt in the editor shows the same date and time

#### Scenario: Date alone

- **WHEN** a link holder saves a receipt with a date and no time
- **THEN** the receipt is saved with that date and no time

#### Scenario: Left blank

- **WHEN** a link holder saves a receipt without touching the date or time
- **THEN** the receipt is saved undated

#### Scenario: Time needs a date

- **WHEN** the date is blank
- **THEN** the time input is disabled

#### Scenario: Clearing the date

- **WHEN** a link holder clears the date of a receipt that has a date and a time, and saves
- **THEN** the receipt has neither

#### Scenario: Correcting the date

- **WHEN** a link holder retypes the day or month of a receipt that has a date and a time
- **THEN** the time is kept

#### Scenario: Outside the tab's dates

- **WHEN** a link holder dates a receipt before the tab's own start day
- **THEN** it is saved without a warning

### Requirement: Incomplete dates and times are not dropped

The expense editor SHALL block saving when the date or time is partly filled in or is not a real date or time, with a message that names the field. It SHALL NOT save the receipt as if the field were blank. The server SHALL refuse an invalid date or time, or a time without a date, and save nothing.

#### Scenario: Half-entered date

- **WHEN** a link holder enters a month and day with no year and saves
- **THEN** nothing is saved and the editor asks for a valid date

#### Scenario: Two-digit year

- **WHEN** a link holder enters the year as 26, which the browser reads as the year 0026, and saves
- **THEN** nothing is saved and the editor asks for a valid date

#### Scenario: Half-entered time

- **WHEN** a link holder sets a date, enters an hour with no minutes, and saves
- **THEN** nothing is saved and the editor asks for a valid time

#### Scenario: Time without a date sent to the server

- **WHEN** a save request carries a time and no date
- **THEN** the server refuses it and nothing is saved

### Requirement: Purchase date on the receipt card

The event page SHALL show a dated receipt's date, and its time when set, with the payer and split mode. The date and time SHALL appear exactly as entered for every viewer, whatever their time zone. An undated receipt SHALL show no date and no placeholder.

#### Scenario: Date and time shown

- **WHEN** anyone opens a tab with a receipt dated July 4, 2026 at 19:42
- **THEN** its card shows "Jul 4, 2026, 7:42 PM" after the payer and split mode

#### Scenario: Date alone shown

- **WHEN** a receipt has a date and no time
- **THEN** its card shows "Jul 4, 2026" and no time

#### Scenario: Viewer in another time zone

- **WHEN** viewers in Tokyo and Toronto open the same tab
- **THEN** both see the same date and time on the receipt

#### Scenario: Undated receipt

- **WHEN** a receipt has no date
- **THEN** its card shows only the payer and split mode

### Requirement: Receipts are listed by when they happened

The event page SHALL list receipts oldest first by purchase date and time. A receipt with a date and no time SHALL count as the start of that day. An undated receipt SHALL be placed by when it was entered, in UTC. Receipts that tie SHALL keep the order they were entered. A participant's share-by-receipt breakdown SHALL use the same order.

#### Scenario: Late entry

- **WHEN** Tuesday's dinner is entered after Wednesday's lunch, and both are dated
- **THEN** the dinner is listed first

#### Scenario: Same day

- **WHEN** three receipts share a date, with times 19:42, 08:15, and none
- **THEN** they are listed as the untimed one, 08:15, then 19:42

#### Scenario: Dated and undated together

- **WHEN** an undated receipt was entered on July 5 and another receipt is dated July 4
- **THEN** the July 4 receipt is listed first

#### Scenario: Tie

- **WHEN** two receipts have the same date and no time
- **THEN** the one entered first is listed first

#### Scenario: No dates

- **WHEN** no receipt on the tab has a date
- **THEN** receipts are listed in the order they were entered

### Requirement: Purchase dates never affect money

Setting, changing, or clearing a purchase date or time SHALL NOT change any balance, share, or suggested payment, even when it reorders receipts.

#### Scenario: Reordering keeps the remainder cents

- **WHEN** a tab with Alice, Bob, and Carol, added in that order, has two equal "As a total" receipts of 1000 cents and 500 cents, both paid by Alice, and the second is dated before the first
- **THEN** Alice still consumes 501 cents (334 + 167), Bob 500 (333 + 167), and Carol 499 (333 + 166), and the suggested payments to Alice are still 500 from Bob and 499 from Carol
