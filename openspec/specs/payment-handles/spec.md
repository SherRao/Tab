# payment-handles Specification

## Purpose
Lets people record how they like to be paid, so that someone settling up with them on a tab knows where to send the money.

## Requirements

### Requirement: User saves a payment handle
A signed-in user SHALL be able to save a handle for Interac e-Transfer, PayPal, Venmo, or Other from the account page, at most one per service. Saving a service that already has a handle SHALL replace it. "Other" SHALL also require a service name. A save SHALL affect only the signed-in user's own account.

#### Scenario: First handle
- **WHEN** a user picks Interac e-Transfer, enters `sam@example.com`, and saves
- **THEN** the account page lists that handle under Interac e-Transfer

#### Scenario: Replace
- **WHEN** a user with a Venmo handle saves another Venmo handle
- **THEN** only the new one is kept

### Requirement: Handles are validated per service
The system SHALL trim input and reject a handle that does not fit its service's format, saving nothing and saying why. The formats are given in the scenarios below. A phone number is 10 to 15 digits, optionally with `+`, spaces, hyphens, dots, or parentheses.

#### Scenario: Interac
- **WHEN** a user saves an Interac handle
- **THEN** it is accepted only if it is an email address or phone number

#### Scenario: PayPal
- **WHEN** a user saves a PayPal handle
- **THEN** it is accepted only if it is an email address, phone number, or PayPal.Me name of 1 to 20 letters or digits

#### Scenario: Venmo
- **WHEN** a user saves a Venmo handle
- **THEN** it is accepted only if it is a phone number, or a username of 5 to 30 letters, digits, hyphens, or underscores with an optional leading `@`

#### Scenario: Other
- **WHEN** a user saves an "Other" handle
- **THEN** it is accepted only with a name of 1 to 30 characters and a handle of 1 to 100

#### Scenario: Wrong format
- **WHEN** a user saves `not an email` for Interac
- **THEN** nothing is saved and the page explains that Interac takes an email or phone number

#### Scenario: Unknown service
- **WHEN** a request names a service outside the list
- **THEN** nothing is saved

### Requirement: Card numbers are rejected
The system SHALL reject an "Other" name or handle containing a payment card number: 13 to 19 digits, ignoring spaces and hyphens, that pass the Luhn check. The field SHALL tell users not to enter bank account or card numbers.

#### Scenario: Card number
- **WHEN** a user saves `4111 1111 1111 1111` as an "Other" handle
- **THEN** nothing is saved

### Requirement: User removes a handle
A signed-in user SHALL be able to remove any of their own handles.

#### Scenario: Remove
- **WHEN** a user removes their PayPal handle
- **THEN** it no longer shows on their account page or on any tab

### Requirement: Only the payer sees a recipient's handles
On a tab, the system SHALL send a recipient's handles only to a signed-in viewer whose own participant has a suggested transfer to that recipient. It SHALL NOT send them to anyone else, including anonymous viewers, the tab owner who does not owe the recipient, and any viewer of a draft tab.

#### Scenario: Viewer owes the recipient
- **WHEN** the viewer has a suggested transfer to Sam, who saved an Interac handle
- **THEN** that transfer shows Sam's handle and a copy button, both in the viewer's summary and on the Settle up tab

#### Scenario: Someone else's transfer
- **WHEN** the viewer sees a suggested transfer from one other person to Sam, and the viewer does not owe Sam
- **THEN** the page contains none of Sam's handles

#### Scenario: Anonymous or draft
- **WHEN** an anonymous viewer opens the tab, or any viewer opens a draft tab
- **THEN** the page contains no handles

#### Scenario: Recipient without handles or account
- **WHEN** the recipient is a guest or has saved no handle
- **THEN** the transfer shows as it did before

### Requirement: The account page says who sees handles
The payment handles control SHALL state that anyone who owes the user money on a tab can see the handles.

#### Scenario: Reading the hint
- **WHEN** a user opens the account page
- **THEN** the control says who can see saved handles
