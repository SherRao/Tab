# event-creation Specification

## Purpose

A dedicated, step-by-step flow at `/create` for opening a new tab, guiding the
user through the tab name and the people on it before generating a share token.

## Requirements

### Requirement: Tab creation happens on a dedicated page

The system SHALL host tab creation at `/create`, separate from the marketing home page, and SHALL require a signed-in viewer.

#### Scenario: Signed-in user opens the create page

- **WHEN** a signed-in user navigates to `/create`
- **THEN** the step-by-step create form is shown, starting at step 1 of 2

#### Scenario: Signed-out user opens the create page

- **WHEN** a signed-out user navigates to `/create`
- **THEN** they are redirected to sign in and returned to `/create` afterwards

### Requirement: User can name the tab

The system SHALL require a non-empty tab name before the user can proceed to the people step.

#### Scenario: Name provided

- **WHEN** the user enters a non-blank name and continues
- **THEN** the form advances to the people step and retains the entered name

#### Scenario: Name blank

- **WHEN** the name is empty or only whitespace
- **THEN** the form does not advance

### Requirement: User can add people to the tab

The system SHALL allow the user to add people — existing accounts, guests, or invite-by-email entries — and SHALL require at least one person besides the creator.

#### Scenario: Enough people added

- **WHEN** the user has added at least one other person
- **THEN** submission is enabled and the added people become participants on the created tab

#### Scenario: Not enough people

- **WHEN** no other person has been added
- **THEN** submission is disabled and the control prompts for one more person

#### Scenario: User returns to the name step

- **WHEN** the user chooses "Back" from the people step
- **THEN** the name step is shown again with the previously entered name intact

### Requirement: Creation generates a shareable link

The system SHALL generate an unguessable share token on submit and send the user to the tab.

#### Scenario: Share token generated

- **WHEN** creation succeeds
- **THEN** the user is redirected to `/e/<token>`, where the share link can be copied

#### Scenario: Creation fails validation

- **WHEN** the submitted name or people list is rejected by the server
- **THEN** the user is returned to `/create` with an inline error explaining that a name and one other person are required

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

### Requirement: User picks the tab's currency

The name step SHALL offer a currency picker listing the supported currencies, pre-selected with the creator's default currency. The created tab SHALL use the submitted currency. The server SHALL reject a currency outside the supported list and return the user to `/create` with an error, creating nothing.

#### Scenario: Default currency is pre-selected

- **WHEN** a user whose default currency is CAD opens `/create`
- **THEN** the currency picker shows "Canadian dollar (CAD)" selected

#### Scenario: Pick another currency

- **WHEN** the user picks "Japanese yen (JPY)", adds people, and creates the tab
- **THEN** the new tab's currency is JPY and its amounts are entered and shown in yen

#### Scenario: Choice survives going back

- **WHEN** the user picks EUR, continues to the people step, and chooses "Back"
- **THEN** the name step still shows EUR selected

#### Scenario: Forged currency

- **WHEN** a create request carries a currency code outside the supported list
- **THEN** no tab is created and the user is returned to `/create` with an error

### Requirement: User can describe the tab at creation

The `/create` form SHALL include an optional, empty description field. A description entered there SHALL be saved with the tab, and a blank one SHALL leave the tab without a description.

#### Scenario: Described at creation

- **WHEN** a user enters "Dinner for ten, split by course" and creates the tab
- **THEN** the new tab's page shows that description

#### Scenario: Left blank

- **WHEN** a user leaves the description empty and creates the tab
- **THEN** the tab is created with no description
