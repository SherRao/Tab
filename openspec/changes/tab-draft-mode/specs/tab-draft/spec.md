# Spec Delta

## Purpose

Lets a tab's owner hold back payments while the group is still adding and fixing receipts, then open them when the numbers are ready.

## ADDED Requirements

### Requirement: Owner moves a tab in and out of draft
The event page SHALL give the event's owner, and nobody else, a control to move the tab to draft and to mark it ready to settle up. The server SHALL reject the change from anyone but the owner. A tab SHALL NOT be a draft unless its owner made it one, including tabs that existed before drafts.

#### Scenario: Move to draft and back
- **WHEN** the owner moves a tab to draft and later marks it ready
- **THEN** the tab is a draft in between and ready afterward

#### Scenario: Non-owner request
- **WHEN** a signed-in user who is not the owner sends a request to change the draft state
- **THEN** the state is unchanged and they see an error saying only the owner can change settings

#### Scenario: New tab
- **WHEN** a user creates a tab
- **THEN** it is not a draft

### Requirement: A draft holds back settle-up
On a draft, the system SHALL NOT show suggested transfers or any control that records a new payment, to any viewer. Settle up SHALL say the tab isn't ready to pay, and SHALL NOT say anyone is settled. Payments already recorded SHALL stay listed, count toward balances, and remain editable and deletable as usual.

#### Scenario: Debtor views a draft
- **WHEN** a viewer who owes 4210 cents opens a draft
- **THEN** no transfer and no "Mark as paid" or "Record a payment" control is shown

#### Scenario: Earlier payment survives
- **GIVEN** a ready tab where B owes A 3000 cents and B has recorded 1000 cents
- **WHEN** the owner moves it to draft
- **THEN** the payment is still listed and B's balance is still -2000 cents

#### Scenario: Ready again
- **WHEN** the owner marks the draft ready
- **THEN** the suggested transfers and payment controls return

### Requirement: A draft is marked and stays editable
The event page SHALL tag a draft as "Draft" for every viewer, including signed-out ones, and SHALL say its balances are not final. Adding, editing, and deleting receipts, people, and groups SHALL work as on a ready tab, for the same people.

#### Scenario: Signed-out viewer
- **WHEN** a signed-out viewer opens a draft
- **THEN** they see the Draft tag and that balances are not final

#### Scenario: Balances follow edits
- **WHEN** a participant adds a 900-cent receipt to a draft, paid by A and split evenly among A, B, and C
- **THEN** balances show A +600, B -300, and C -300 cents
