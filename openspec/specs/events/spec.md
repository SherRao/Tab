# events Specification

## Purpose

Lets a person create an event (trip, night out) with named participants and share it through an unguessable link. The link is the only access mechanism in v1: anyone holding it can view the event and manage its expenses.

## Requirements

### Requirement: Event creation

The system SHALL allow a signed-in user to create an event with a name and an initial list of people. Participants themselves do not need accounts — they can be added as guests. See the `event-creation` capability for the creation flow.

#### Scenario: Create event with participants

- **WHEN** a user submits an event name and at least two participant names
- **THEN** the system creates the event, stores the participants as name-only entries, and presents a shareable link

#### Scenario: Reject empty participants

- **WHEN** a user submits an event with fewer than two participants
- **THEN** the system rejects creation with a validation message

### Requirement: Shareable link access

The system SHALL give each event an unguessable link (random high-entropy token) that grants full access to view and modify the event and its expenses.

#### Scenario: Open shared link

- **WHEN** anyone opens a valid event link
- **THEN** they can view all expenses, balances, and settlements for that event

#### Scenario: Invalid or unknown link

- **WHEN** someone opens a link that does not correspond to any event
- **THEN** the system shows a not-found page without revealing whether events exist

### Requirement: Participant management

The system SHALL allow participants to be added to an existing event by anyone with the link.

#### Scenario: Add a participant mid-event

- **WHEN** a link holder adds a new participant name
- **THEN** the participant becomes available as a payer and line-item assignee, and participates in even/group splits going forward

#### Scenario: Participant with past expenses

- **WHEN** a participant is added after expenses exist
- **THEN** their balance is computed only from expenses recorded after they were added; prior expenses are unaffected

### Requirement: Link-based access trade-off

The system SHALL treat possession of the link as authorization: no per-user identity, roles, or permissions exist in v1.

#### Scenario: Any holder can edit

- **WHEN** any person holding the link edits or deletes an expense
- **THEN** the change is applied immediately without additional authorization

### Requirement: Events carry an optional date

An event SHALL store an optional start day and an optional end day as calendar dates with no time or time zone. An event with neither is undated; with only a start day it is a single day; with both it is a range whose end is after its start. Events created before this change are undated.

#### Scenario: Calendar day is stable across time zones

- **WHEN** a tab dated 2026-07-04 is viewed from any time zone
- **THEN** it shows July 4, 2026, never July 3 or July 5

#### Scenario: Existing tabs

- **WHEN** a tab created before dates existed is viewed
- **THEN** it is shown as undated, with no date line and no error

### Requirement: Event page shows the date

The event page SHALL show the event's date under its name when one is set, to anyone who can view the event. A single day shows as one date; a range shows its start and end. An undated event shows no date line.

#### Scenario: Single day on the event page

- **WHEN** a viewer opens a tab dated 2026-07-04
- **THEN** the header shows "Jul 4, 2026" under the tab name

#### Scenario: Range on the event page

- **WHEN** a viewer opens a tab dated 2026-07-04 through 2026-07-06
- **THEN** the header shows the range, for example "Jul 4 – 6, 2026"

#### Scenario: Range across years

- **WHEN** a viewer opens a tab dated 2026-12-30 through 2027-01-02
- **THEN** the header shows both years, for example "Dec 30, 2026 – Jan 2, 2027"

### Requirement: Tabs list shows the event date

The `/tabs` list SHALL show each tab's event date or range when set, and SHALL show the tab's creation date for an undated tab, as it does today.

#### Scenario: Dated tab in the list

- **WHEN** the user's tabs include one dated 2026-07-04 through 2026-07-06 and created on 2026-06-20
- **THEN** its row shows the July 4–6 range, not June 20

#### Scenario: Undated tab in the list

- **WHEN** the user's tabs include an undated tab created on 2026-06-20
- **THEN** its row shows Jun 20
