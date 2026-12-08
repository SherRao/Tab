# Spec Delta

## ADDED Requirements

### Requirement: User can optionally date the tab

The name step SHALL offer an optional date field for when the event took place. The user MAY leave it blank, pick a single day, or switch to a date range with a start and end day. The date SHALL NOT be required to continue or to create the tab.

#### Scenario: Date left blank

- **WHEN** the user enters a name, leaves the date empty, and completes the flow
- **THEN** the tab is created with no date

#### Scenario: Single day picked

- **WHEN** the user picks one day (for example 2026-07-04) and completes the flow
- **THEN** the tab is created dated 2026-07-04 with no end date

#### Scenario: Date range picked

- **WHEN** the user switches to a range, picks a start of 2026-07-04 and an end of 2026-07-06, and completes the flow
- **THEN** the tab is created dated 2026-07-04 through 2026-07-06

#### Scenario: Switching back to a single day

- **WHEN** the user picks a range and then switches back to a single day
- **THEN** the end day is discarded and only the start day is submitted

#### Scenario: Date kept across steps

- **WHEN** the user picks a date, continues to the people step, and chooses "Back"
- **THEN** the name step shows the previously picked date or range intact

#### Scenario: Range end not after start

- **WHEN** the user picks a range whose end day is on or before its start day
- **THEN** the form does not advance and shows that the end must be after the start

#### Scenario: Range end without a start

- **WHEN** the user picks a range end day but leaves the start day empty
- **THEN** the form does not advance and asks for a start day

### Requirement: Server validates the tab date

The server SHALL accept a submitted date only as a valid calendar day in `YYYY-MM-DD` form. An end day SHALL be rejected without a start day, or when it is on or before the start day. A rejected date SHALL return the user to `/create` with an inline error about the date, and no tab is created.

#### Scenario: Malformed date

- **WHEN** the submitted start day is `2026-02-30` or not a date at all
- **THEN** no tab is created and the user is returned to `/create` with a date error

#### Scenario: End without start

- **WHEN** an end day is submitted with no start day
- **THEN** no tab is created and the user is returned to `/create` with a date error

#### Scenario: End on the start day

- **WHEN** the submitted start and end days are both 2026-07-04
- **THEN** no tab is created and the user is returned to `/create` with a date error
