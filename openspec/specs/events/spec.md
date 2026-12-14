# events Specification

## Purpose

Lets a person create an event (trip, night out) with named participants and share it through an unguessable link. Holding the link is enough to view the event; changing it also takes a signed-in account, and a few changes are reserved for the event's owner.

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

The system SHALL give each event an unguessable link (random high-entropy token). Anyone holding the link SHALL be able to view the event, signed in or not; changing it follows the access tiers below.

#### Scenario: Open shared link

- **WHEN** anyone opens a valid event link
- **THEN** they can view all expenses, balances, and settlements for that event

#### Scenario: Invalid or unknown link

- **WHEN** someone opens a link that does not correspond to any event
- **THEN** the system shows a not-found page without revealing whether events exist

### Requirement: Participant management

The system SHALL allow any signed-in user with the link to add participants to an existing event; they need not be a participant themselves.

#### Scenario: Add a participant mid-event

- **WHEN** a signed-in link holder adds a new participant name
- **THEN** the participant becomes available as a payer and line-item assignee, and participates in even/group splits going forward

#### Scenario: Participant with past expenses

- **WHEN** a participant is added after expenses exist
- **THEN** their balance is computed only from expenses recorded after they were added; prior expenses are unaffected

### Requirement: Access tiers

Access to an event SHALL come in three tiers. Viewing SHALL need only the link. Writes (adding people, expenses, groups, and claim requests) SHALL need the link and a signed-in account, and any signed-in user with the link may make them. Deleting the event, changing its settings, and deciding claims SHALL be owner-only. Payment records follow the `payments` capability.

#### Scenario: Signed-out viewer reads but cannot write

- **WHEN** a signed-out person holding the link tries to add, edit, or delete an expense
- **THEN** nothing changes and they are sent to sign in

#### Scenario: Any signed-in link holder can edit

- **WHEN** a signed-in user who holds the link but is not a participant edits or deletes an expense
- **THEN** the change is applied

#### Scenario: Owner-only changes

- **WHEN** a signed-in user who is not the owner tries to delete the event, change its settings, or approve or deny a claim
- **THEN** nothing changes and they see an error saying only the owner can do that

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

### Requirement: A failed invite link is reported

When signing in or signing up from an invite cannot link the account to the invited participant, sign-in SHALL still succeed. If the person is headed to that event, its page SHALL tell them they were not linked and why. The URL SHALL carry only a reason code.

#### Scenario: Account already in the event

- **WHEN** a person who is already a participant opens an invite for another participant of the same event
- **THEN** they are signed in, the invited participant stays unlinked, and the event page says their account is already in the tab

### Requirement: Tabs list shows each tab's total

Each row of the `/tabs` list SHALL show the tab's total: the sum in cents of every receipt's total on the tab, matching the receipts total in the event page header.

#### Scenario: Tab with receipts

- **WHEN** the viewer's tabs include one with receipts of $10.00 and $2.50
- **THEN** its row shows "$12.50 total"

#### Scenario: Owner who isn't a participant

- **WHEN** the viewer owns a tab with a $9.99 receipt but isn't one of its participants
- **THEN** the row shows "$9.99 total" and no balance

### Requirement: Tabs list shows the viewer's balance

When the signed-in viewer is a participant on a tab, its row SHALL show the viewer's net balance as "You owe", "You get back", or "You're settled" with the amount. The amount SHALL equal, to the cent, what the event page's "Your balance" card shows for that viewer, including group shares, rounding remainders, and recorded payments. The words SHALL carry the meaning; color only reinforces it.

#### Scenario: Viewer owes on a tab

- **WHEN** the viewer is on a tab whose only receipt is $10.00 paid by a friend and split evenly among the viewer, the friend, and a guest
- **THEN** the row shows "$10.00 total" and "You owe $3.34", the viewer taking the remainder cent as on the event page (3.34 / 3.33 / 3.33)

#### Scenario: Recorded payment changes the balance

- **WHEN** the viewer paid a $10.00 receipt split evenly three ways and a guest has recorded paying the viewer $2.00
- **THEN** the row shows "You get back $4.66" (1000 − 334 − 200 cents), the same as the event page

#### Scenario: Settled tab

- **WHEN** the viewer is on a tab with no receipts, or whose balance nets to zero
- **THEN** the row shows "You're settled"

#### Scenario: Owner who isn't a participant

- **WHEN** the viewer owns a tab with a $9.99 receipt but isn't one of its participants
- **THEN** the row shows "$9.99 total" and no balance

#### Scenario: Narrow screen

- **WHEN** the list is viewed 390px wide
- **THEN** the date, total, and balance sit below the tab name and nothing overflows the row
