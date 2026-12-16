# event-deletion Specification

## Purpose

Lets a tab's owner permanently delete it, along with everything on it, which also ends its share link.

## Requirements

### Requirement: Owner can delete an event

The event's owner SHALL be able to permanently delete it from the danger zone of its settings page, after confirming in a dialog that names the tab. Deleting SHALL remove the event and everything on it: participants, claims, groups, expenses with their line items and shares, and payments. It SHALL NOT be undoable.

#### Scenario: Owner deletes a tab

- **WHEN** the owner chooses "Delete tab" on the settings page and confirms
- **THEN** the event and everything on it are removed and the owner lands on `/tabs`, which no longer lists it

#### Scenario: Tab with recorded payments

- **WHEN** the owner deletes a tab that has expenses and recorded payments
- **THEN** its payments are removed with the rest of it

#### Scenario: Owner backs out

- **WHEN** the owner chooses "Delete tab" and cancels the dialog
- **THEN** nothing is deleted

#### Scenario: Deletion fails

- **WHEN** the deletion can't be completed
- **THEN** nothing is removed and the settings page says the tab could not be deleted

#### Scenario: Event page has no delete control

- **WHEN** anyone, including the owner, views the event page
- **THEN** no "Delete tab" control is shown there

### Requirement: Non-owner cannot delete an event

The system SHALL reject a deletion from anyone but the event's owner, leaving the event unchanged, even when the request is sent directly rather than through the page.

#### Scenario: Non-owner attempts to delete

- **WHEN** a signed-in user who is not the owner submits a deletion
- **THEN** the event is unchanged and they land on the event page with an error saying only the owner can delete it

#### Scenario: Signed-out request

- **WHEN** a request to delete an event arrives with no session
- **THEN** nothing is deleted and the visitor is sent to sign in

### Requirement: Share link stops working after deletion

A deleted event's share link SHALL stop working immediately and SHALL show the same not-found page as a link that never existed, so a link never reveals whether a tab once existed.

#### Scenario: Share link after deletion

- **WHEN** anyone opens the share link of a deleted event
- **THEN** they see the not-found page, with nothing saying the event was deleted
