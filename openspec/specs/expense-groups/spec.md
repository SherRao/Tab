# expense-groups Specification

## Purpose
Event-scoped participant groups that act as live shortcuts when a receipt is split "As a total" or a line item is assigned. Groups persist on the event, can be managed from the event page or while splitting, and resolve to their current members whenever balances are computed (live link).

## Requirements

### Requirement: Group creation and membership

The system SHALL let anyone who may write to the event (see "Access tiers" in `events`) create named groups within an event and choose their members, from the expense editor or the event page. A group SHALL have a name and at least one member.

#### Scenario: Create group from split UI

- **WHEN** a user taps "New group" in the split-between row and enters name "Car A" with Alice and Bob
- **THEN** a row is inserted into `groups` and `participantGroup` with Alice and Bob as members

#### Scenario: Group persists on event

- **WHEN** a group is created
- **THEN** it appears in the group-pill row for all future expenses in that event

#### Scenario: Edit group membership

- **WHEN** a user edits a group's members
- **THEN** `participantGroup` rows are updated to reflect the new membership

#### Scenario: Signed-out viewer

- **WHEN** a signed-out viewer opens an event with groups
- **THEN** they see each group and its members, with no way to add or edit one

### Requirement: A group in use can't be deleted

The system SHALL let anyone who may write to the event delete a group, unless an expense's split still references it.

#### Scenario: Delete an unused group

- **WHEN** a user deletes a group no expense splits by
- **THEN** the group is removed and no balance changes

#### Scenario: Delete a group an expense uses

- **WHEN** a user tries to delete "Car A" while an expense is split by it
- **THEN** the group and the expense are unchanged, and the user is told to change that receipt's split first

### Requirement: Group resolution at compute time (live link)

The system SHALL resolve group membership at balance-compute time, not at save time.

#### Scenario: Past expense reflects new group member

- **WHEN** an expense was saved with group "Car A" (Alice, Bob)
- **AND** later Carol is added to "Car A"
- **THEN** recomputing balances includes Carol in that expense's participant set

#### Scenario: Past expense reflects removed group member

- **WHEN** an expense was saved with group "Car A" (Alice, Bob, Carol)
- **AND** later Carol is removed from "Car A"
- **THEN** recomputing balances excludes Carol from that expense's participant set

#### Scenario: Multiple groups union their members

- **WHEN** an expense has equal share rows for group A and group B, whose memberships overlap
- **THEN** the resolved participant set is the union (deduplicated) of both groups' current members

### Requirement: Group selection in expense editor

For an "As a total" split, the system SHALL display group pills in the split-between row and allow selecting them. While any group is selected, everyone in the split SHALL have an equal share, and custom percentages or amounts SHALL NOT be offered.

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

For a "By items" split, the system SHALL let a line item be assigned to groups as well as to individual people. A group assigned to a line item SHALL share it equally by the group's current members, and a person reached through several assignments SHALL count once. A line assigned to a group SHALL NOT be split by units.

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

- **WHEN** user selects group "Car A" for an "As a total" expense
- **THEN** `expense_shares` row has `groupId = Car A ID`, `participantId = NULL`, `weightType = 'equal'`

#### Scenario: Explicit participant shares have no groupId

- **WHEN** user selects Alice explicitly (not via group)
- **THEN** `expense_shares` row has `participantId = Alice ID`, `groupId = NULL`
