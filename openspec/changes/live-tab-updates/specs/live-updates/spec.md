# Spec Delta

## Purpose

Keeps an open event page current when other people change the tab, without the viewer having to reload it.

## ADDED Requirements

### Requirement: An open event page picks up changes
While the event page is visible and its checks succeed, it SHALL show changes made to the tab elsewhere within about 15 seconds, for every viewer, signed in or not. Changes SHALL include anything the page shows from the tab: its details and settings, people and their display names, pictures, and payment handles, claims, groups, receipts, and payments, whether added, edited, or removed.

#### Scenario: Receipt added by someone else
- **WHEN** a viewer has the event page open and another participant saves a receipt of 4210 cents
- **THEN** the receipt, the total, and the balances update on the viewer's page without a reload

#### Scenario: Payment deleted
- **WHEN** a payment is deleted while an anonymous viewer has the page open
- **THEN** the payment disappears and the balances change on that viewer's page

#### Scenario: Claim decided
- **WHEN** the owner approves a viewer's claim while the viewer has the page open
- **THEN** the viewer's page shows them as that person, with the controls that gives them

#### Scenario: Change undone and made again
- **WHEN** someone adds a person to a group, the viewer removes them, and the person is added again elsewhere
- **THEN** the viewer's page shows them in the group

#### Scenario: Change while the page loads
- **WHEN** the tab changes after the server starts building the page but before the viewer sees it
- **THEN** the page still picks up that change

### Requirement: Updating keeps the viewer's place
Updating SHALL NOT reload the page, scroll it to the top, change the selected section, or clear text being typed, except that the first update after a new Tab release, or one whose request fails, MAY reload the page. The page SHALL NOT start an update while a dialog is open; it SHALL catch up after the dialog closes.

#### Scenario: Reading further down
- **WHEN** the page updates while a viewer on Settle up has scrolled down
- **THEN** Settle up stays selected and the page doesn't jump to the top

#### Scenario: Recording a payment
- **WHEN** a viewer is filling in the payment dialog and someone else records a payment that removes the suggested transfer it was opened from
- **THEN** the dialog stays open with what was typed, and the page updates once it closes

#### Scenario: Dialog opened during a check
- **WHEN** a viewer opens a dialog while a check is in progress and the check finds a change
- **THEN** the page doesn't update until the dialog closes

#### Scenario: New release
- **WHEN** Tab is released while a page is open and the tab then changes
- **THEN** the page shows the change, by reloading if it has to

### Requirement: The viewer is told about an update
When the page updates in place because of a change made elsewhere, it SHALL say so in a short note that disappears by itself, is announced politely to screen readers, and does not take focus or block the page. The viewer's own changes SHALL NOT show the note.

#### Scenario: Someone else adds a receipt
- **WHEN** another participant's receipt appears on the viewer's open page
- **THEN** a note says the tab was updated, and disappears after a few seconds

#### Scenario: Own change
- **WHEN** a viewer records a payment themselves
- **THEN** the page updates without the note

### Requirement: Checks pause while the page is hidden
The page SHALL NOT check for changes while it is hidden, and SHALL check as soon as it is visible again.

#### Scenario: Back from another app
- **WHEN** a viewer switches to another browser tab, or to another app on a phone, the tab changes, and they switch back
- **THEN** the page made no checks while hidden and checks at once on return

### Requirement: Failed checks are harmless
A failed check SHALL leave the page as it is, show no error, and be retried less often until one succeeds. The page SHALL NOT update repeatedly for the same change.

#### Scenario: Connection lost
- **WHEN** checks fail for a few minutes because the viewer has no connection, and it comes back
- **THEN** the page stays readable throughout, and picks up changes again within about 2 minutes

#### Scenario: Nothing changed
- **WHEN** the tab doesn't change
- **THEN** the page doesn't update

### Requirement: A deleted tab stops showing
When the tab is deleted, a page still open on it SHALL show the same result as opening its link, and SHALL stop checking.

#### Scenario: Owner deletes the tab
- **WHEN** the owner deletes a tab that a viewer has open
- **THEN** the viewer's page changes to the not-found page

### Requirement: The change check reveals nothing
Checking for changes SHALL need only the share link, as viewing does. The answer SHALL contain only an opaque version, the same for every viewer, and SHALL NOT be cached. An unknown link SHALL get a not-found answer. Checking SHALL NOT change any data or extend a session.

#### Scenario: Anonymous check
- **WHEN** a signed-out visitor with the link checks a tab
- **THEN** they get its version and no names, emails, payment handles, or amounts

#### Scenario: Unknown link
- **WHEN** a check names a link that doesn't exist
- **THEN** the answer is not found
