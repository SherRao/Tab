# Spec Delta

## MODIFIED Requirements

### Requirement: Payment history is visible on the event page

The system SHALL display the event's payment history, newest first, below the suggestions on the event page's Settle up tab, showing sender, recipient, amount, note when present, and creation time. When a payment was recorded by someone other than the payer, the row SHALL also name the user who recorded it. Each row the current viewer may edit (see "Who can edit or delete a payment") SHALL expose edit and delete affordances.

#### Scenario: Viewing history

- **WHEN** any viewer opens the Settle up tab
- **THEN** they see every recorded payment for that event below the settle-up suggestions

#### Scenario: Empty history

- **WHEN** no payments have been recorded
- **THEN** the history section is hidden

#### Scenario: Recorded by someone else

- **WHEN** the owner, Alex, recorded a payment from guest G to participant C
- **THEN** the history row shows that G paid C and that the payment was recorded by Alex

#### Scenario: Recorded by the payer

- **WHEN** B recorded their own payment to A, or the payment predates recorder tracking
- **THEN** the history row shows no "recorded by" line
