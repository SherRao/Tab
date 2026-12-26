# Spec Delta

## MODIFIED Requirements

### Requirement: Group selection in expense editor

The system SHALL offer groups in the split picker, for the whole receipt, a line, or the leftover. While any group is selected, everyone in the split SHALL have an equal share, and custom percentages or amounts SHALL NOT be offered.

#### Scenario: Tap group pill unions current selection

- **WHEN** user taps "Car A" pill while Alice is already selected
- **THEN** Alice remains selected and Bob is added (union behavior)

#### Scenario: Group pill shows member count

- **WHEN** group "Car A" has 2 members
- **THEN** the pill displays "Car A (2)"

#### Scenario: Explicit participant + group selection

- **WHEN** user selects Alice explicitly and also taps "Car A" (which includes Bob)
- **THEN** the resolved set is Alice + Bob (no duplicates)

#### Scenario: Custom shares with a group selected

- **WHEN** a user selects "Car A" on a split where Alice had a 60% share
- **THEN** the editor says groups split evenly and that clearing the group pills allows custom shares

### Requirement: Group assignment on a line item

The system SHALL let a line item be assigned to groups as well as to individual people. A group assigned to a line item SHALL share it equally by the group's current members, and a person reached through several assignments SHALL count once. A line assigned to a group SHALL NOT be split by units.

#### Scenario: Assign a line item to a group

- **WHEN** a user taps the group "Car A" (Bob, Carol) under a $10.00 line item
- **THEN** the line item is split equally between Bob and Carol, with no one else charged for it

#### Scenario: Group and person on the same line

- **WHEN** a line item is assigned to "Car A" (Bob, Carol) and to Alice
- **THEN** Alice, Bob and Carol share it equally

#### Scenario: Line item group shown on the receipt

- **WHEN** a receipt has a line item assigned to a group
- **THEN** the receipt lists the group's current members beside that line item

#### Scenario: Group in use by a line item can't be deleted

- **WHEN** a user deletes a group that only a line item's split references
- **THEN** the group is kept and the user is told to change that receipt's split first

### Requirement: Group ID stored on expense shares

The system SHALL store group references on `expense_shares` to enable live resolution.

#### Scenario: Shares row references group instead of participant

- **WHEN** user selects group "Car A" for a whole-split expense
- **THEN** `expense_shares` row has `groupId = Car A ID`, `participantId = NULL`, `weightType = 'equal'`

#### Scenario: Explicit participant shares have no groupId

- **WHEN** user selects Alice explicitly (not via group)
- **THEN** `expense_shares` row has `participantId = Alice ID`, `groupId = NULL`
