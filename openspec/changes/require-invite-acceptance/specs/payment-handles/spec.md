# Spec Delta

## MODIFIED Requirements

### Requirement: Only the payer sees a recipient's handles
On a tab, the system SHALL send a recipient's handles only when the recipient's account is linked there and the signed-in viewer's own participant has a suggested transfer to them. It SHALL NOT send them to anyone else, including anonymous viewers, the tab owner who does not owe the recipient, and any viewer of a draft tab.

#### Scenario: Viewer owes the recipient
- **WHEN** the viewer has a suggested transfer to Sam, who saved an Interac handle
- **THEN** that transfer shows Sam's handle and a copy button, both in the viewer's summary and on the Settle up tab

#### Scenario: Recipient has not accepted
- **WHEN** the viewer has a suggested transfer to Sam, who is invited but has not accepted
- **THEN** the page contains none of Sam's handles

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
The payment handles control SHALL state that anyone who owes the user money on a tab the user has joined can see the handles.

#### Scenario: Reading the hint
- **WHEN** a user opens the account page
- **THEN** the control says who can see saved handles
