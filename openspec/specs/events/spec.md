# events Specification

## Purpose

Lets a person create an event (trip, night out) with named participants and share it through an unguessable link. Holding the link is enough to view the event; changing it also takes being on the tab, and a few changes are reserved for the event's owner.

## Requirements

### Requirement: Event creation

The system SHALL allow a signed-in user to create an event with a name and at least one other person. The creator SHALL become the event's owner and SHALL be added as a participant linked to their account. Other people do not need accounts; the `participants` capability describes the ways to add them, and `event-creation` the creation flow.

#### Scenario: Create event with participants

- **WHEN** a signed-in user submits an event name and one other person
- **THEN** the system creates the event with two participants, the creator and that person, and opens the event page, which has a shareable link

#### Scenario: Reject a tab with nobody else

- **WHEN** a user submits an event with no other person
- **THEN** no event is created and they see a message asking for a name and at least one other person

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor tries to create an event
- **THEN** nothing is created and they are sent to sign in

### Requirement: Event ownership

Every event SHALL have one owner: the account that created it, or the account the tab was later handed to. An event SHALL NOT be left without an owner, so its owner's account cannot be deleted while it owns any tab. The `/tabs` page SHALL list the events the viewer owns, and separately the ones they are on but don't own, each linking to its event page.

#### Scenario: Creator becomes owner

- **WHEN** a signed-in user creates an event
- **THEN** their account is its owner

#### Scenario: Owned and shared tabs

- **WHEN** a user who owns "Ski Trip" and is a participant on a friend's "Dinner" opens `/tabs`
- **THEN** "Ski Trip" is listed under the tabs they own and "Dinner" under the tabs they're on

#### Scenario: Signed-out visitor opens the list

- **WHEN** a signed-out visitor opens `/tabs`
- **THEN** they are sent to sign in and returned to `/tabs` afterward

#### Scenario: Handed-over tab moves to the new owner's list

- **WHEN** the owner of "Ski Trip" hands it to a participant linked to another account, and that account opens `/tabs`
- **THEN** "Ski Trip" is listed under the tabs that account owns, and the previous owner sees it under the tabs they're on

#### Scenario: Owner's account cannot be deleted while it owns a tab

- **WHEN** the owner of "Ski Trip" tries to delete their account before handing the tab over
- **THEN** the deletion is refused and "Ski Trip" stays owned by that account

### Requirement: Shareable link access

The system SHALL give each event an unguessable link (random high-entropy token). Anyone holding the link SHALL be able to view the event, signed in or not; changing it follows the access tiers below.

#### Scenario: Open shared link

- **WHEN** anyone opens a valid event link
- **THEN** they can view all expenses, balances, and settlements for that event

#### Scenario: Invalid or unknown link

- **WHEN** someone opens a link that does not correspond to any event
- **THEN** the system shows a not-found page without revealing whether events exist

### Requirement: Participant management

The system SHALL allow the people who may write to an event (see "Access tiers") to add participants to it. Adding someone SHALL NOT change splits that name specific people. Anything split among everyone by default (see "Costs nobody is assigned" in the `expenses` capability) SHALL include the new person.

#### Scenario: Add a participant mid-event

- **WHEN** someone on the tab adds a new person
- **THEN** that person can be picked as a payer, an item's assignee, and a group member

#### Scenario: Past expenses split between named people

- **WHEN** Carol is added after a $30.00 expense was split equally between Alice and Bob
- **THEN** Alice and Bob still consume $15.00 each and Carol's balance is $0.00

#### Scenario: Past expenses with an unassigned item

- **WHEN** Carol is added to a tab of Alice and Bob that has a $30.00 line item with no assignees
- **THEN** the item is now split three ways and each consumes $10.00

### Requirement: Access tiers

Access to an event SHALL come in three tiers. Viewing SHALL need only the link. Writes (adding people, expenses, and groups, and editing or deleting expenses and groups) SHALL need the link and an account that is the event's owner or is linked to a participant on it. Deleting the event, changing its settings, and deciding claims SHALL be owner-only. Asking to claim a guest SHALL need only the link and a signed-in account, as it is how someone gets onto a tab (see `participant-claims`). A pending or denied claim SHALL NOT grant write access. Payment records follow the `payments` capability. The event page SHALL offer write controls only to those who may use them, and SHALL tell a signed-in viewer who may not why.

#### Scenario: Signed-out viewer reads but cannot write

- **WHEN** a signed-out person holding the link tries to add, edit, or delete an expense
- **THEN** nothing changes and they are sent to sign in

#### Scenario: Signed-in user who is not on the tab

- **WHEN** a signed-in user who holds the link but is not on the tab tries to add a person, or add, edit, or delete an expense or group
- **THEN** nothing changes and they are told only people on the tab can make changes

#### Scenario: Claim still waiting

- **WHEN** a user whose claim is pending opens the event page
- **THEN** they see no way to add a receipt and are told they can once the owner approves

#### Scenario: Claim approved

- **WHEN** the owner approves a user's claim
- **THEN** that user can add expenses to the tab

#### Scenario: Owner-only changes

- **WHEN** a signed-in user who is not the owner tries to delete the event, change its settings, or approve or deny a claim
- **THEN** nothing changes and they see an error saying only the owner can do that

### Requirement: Events carry an optional date

An event SHALL store an optional start day and an optional end day as calendar dates with no time or time zone. An event with neither is undated; with only a start day it is a single day; with both it is a range whose end is after its start. Events created before dates existed are undated.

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

The `/tabs` list SHALL show each tab's event date or range when set, and SHALL show the tab's creation date for an undated tab.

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

#### Scenario: Invite already used by another account

- **WHEN** a person opens an invite whose participant is already linked to a different account
- **THEN** they are signed in, that link is unchanged, and the event page says the invite belongs to another account

### Requirement: Tabs list shows each tab's total

Each row of the `/tabs` list SHALL show the tab's total: the sum in cents of every receipt's total on the tab, matching the receipts total in the event page header.

#### Scenario: Tab with receipts

- **WHEN** the viewer's tabs include one with receipts of $10.00 and $2.50
- **THEN** its row shows "$12.50 total"

### Requirement: Tabs list shows the viewer's balance

When the signed-in viewer is a participant on a tab, its row SHALL show the viewer's net balance as "You owe" or "You get back" with the amount, or as "You're settled" when it is zero. The amount SHALL equal, to the cent, the viewer's net balance on the event page, including group shares, rounding remainders, and recorded payments. The words SHALL carry the meaning; color only reinforces it.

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

### Requirement: Link previews name the tab

The event page SHALL give apps that unfurl links a preview titled with the event's name, described by its date or range (when set), number of participants, and currency, with the site's preview image. The preview SHALL NOT include amounts, balances, receipts, or anyone's name or email. A link that matches no event SHALL get the site's generic preview.

#### Scenario: Dated tab shared in a chat

- **WHEN** the link to "Lisbon trip", dated 2026-07-04, with four participants and amounts in EUR, is pasted into a chat app
- **THEN** the preview is titled "Lisbon trip" and reads "Jul 4, 2026 · 4 people · EUR"

#### Scenario: Undated tab

- **WHEN** the link to an undated tab is unfurled
- **THEN** the preview text gives the number of people and the currency, with no date

#### Scenario: Deleted or mistyped link

- **WHEN** a link that matches no event is unfurled
- **THEN** the preview is the site's generic one

### Requirement: Tab description

A tab SHALL have an optional description: plain text of at most 500 characters, with line breaks kept and no Markdown or links. Blank means no description. The event page SHALL show a non-blank description under the tab's title, to anyone who can open the tab. A tab with no description SHALL look the same as before the description existed.

#### Scenario: Described tab

- **WHEN** a link holder opens a tab whose description is "Four nights in Lisbon\nAirbnb only"
- **THEN** the description appears under the title with its line break, and any markup in it is shown as plain text

#### Scenario: No description

- **WHEN** a link holder opens a tab with no description
- **THEN** no description block appears

### Requirement: Ownership transfer

The owner SHALL be able to transfer the event's ownership to another participant linked to a signed-in account. The transfer SHALL take effect immediately and SHALL NOT need the new owner's acceptance. Only the current owner SHALL transfer.

#### Scenario: Owner hands the tab to a linked participant

- **WHEN** the owner of "Ski Trip" transfers ownership to a participant linked to Sam's account
- **THEN** Sam's account becomes the event's owner immediately, and the previous owner is still a participant on the tab

#### Scenario: Previous owner loses owner-only actions

- **WHEN** the previous owner opens "Ski Trip" after the transfer
- **THEN** they no longer see the Settings control, and their settings, delete, and claim-approval requests are refused with an error saying only the owner can do that

#### Scenario: Previous owner keeps participant rights

- **WHEN** the previous owner adds an expense after the transfer
- **THEN** the expense is saved, because they are still linked to a participant on the tab

#### Scenario: Only linked participants are eligible

- **WHEN** the owner is offered the people they can hand the tab to
- **THEN** the current owner is excluded, and a guest or an invited participant with no linked account is excluded too

#### Scenario: Guest is not eligible

- **WHEN** the owner submits a transfer to a guest participant with no linked account
- **THEN** nothing changes and the owner sees an error saying the tab can only go to someone with an account on it

#### Scenario: Invited participant is not eligible

- **WHEN** the owner submits a transfer to a participant who has been invited but has not signed in
- **THEN** nothing changes and the owner sees the same error

#### Scenario: Non-owner cannot transfer

- **WHEN** a signed-in participant who is not the owner submits a transfer for the event
- **THEN** nothing changes and they see an error saying only the owner can do that

#### Scenario: Transfer to the current owner

- **WHEN** the owner submits a transfer naming their own participant
- **THEN** nothing changes

#### Scenario: Signed-out request

- **WHEN** a transfer request arrives with no session
- **THEN** nothing changes and the visitor is sent to sign in
