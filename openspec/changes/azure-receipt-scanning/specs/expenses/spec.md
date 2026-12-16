# Spec Delta

## MODIFIED Requirements

### Requirement: Optional purchase date and time

The system SHALL let a signed-in link holder give an expense an optional calendar date and, once a date is set, an optional time of day, when creating or editing it. Both SHALL start blank on a new expense, except that one drafted from a scan SHALL start with the date and time read from the receipt, when they were read. They SHALL be stored separately from the time the expense was entered, which editing SHALL NOT change.

#### Scenario: Date and time

- **WHEN** a link holder saves a receipt dated July 4, 2026 at 19:42
- **THEN** both are stored, and reopening the receipt in the editor shows the same date and time

#### Scenario: Date alone

- **WHEN** a link holder saves a receipt with a date and no time
- **THEN** the receipt is saved with that date and no time

#### Scenario: Left blank

- **WHEN** a link holder saves a receipt without touching the date or time
- **THEN** the receipt is saved undated

#### Scenario: Read from a scan

- **WHEN** a scan reads the receipt's date and time
- **THEN** the editor opens with both filled in, and the user can change or clear them before saving

#### Scenario: Not read from a scan

- **WHEN** a scan doesn't read a date it can use
- **THEN** the editor opens with both blank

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
