# payments Specification

## Purpose
Lets participants record direct participant-to-participant payments on an event so the ledger reflects money that has actually changed hands, not just what the settle-up view suggests.

## Requirements

### Requirement: Record a payment

The system SHALL allow an authorized viewer (see "Who can record a payment") to record a payment on an event, capturing the sender, recipient, amount in the currency's minor unit, an optional note of up to 200 characters, the user who recorded it, and a creation timestamp. The amount MAY be any positive value up to 100,000,000 minor units, including one that does not exactly match a suggested transfer.

#### Scenario: Free-form payment

- **WHEN** the payer opens "Record a payment", picks a recipient in the event, and enters an amount
- **THEN** the payment is saved to the event and appears immediately in balances and payment history

#### Scenario: Mark a suggested transfer as paid

- **WHEN** a viewer allowed to record the transfer's payment taps "Mark as paid" on a suggested settle-up row
- **THEN** a payment form opens pre-filled with the suggested sender, recipient, and amount, editable before save

#### Scenario: Partial payment

- **WHEN** the suggested settlement is B pays A $30 and B records a $20 payment
- **THEN** the payment is saved and the suggested settlement recomputes to B pays A $10

#### Scenario: Overpayment

- **WHEN** B records a $50 payment to A while owing only $30
- **THEN** the payment is saved and the suggested settlement now shows A owing B $20

#### Scenario: Exact cents are preserved

- **WHEN** the owner records a payment of 1234 cents from guest G to participant C, and G's net balance was -5000 cents
- **THEN** G's net balance becomes exactly -3766 cents and C's net balance decreases by exactly 1234 cents, with no rounding applied

### Requirement: Payments update balances immediately without receiver confirmation

The system SHALL apply a saved payment to the ledger the moment it is written, with no pending or approval state. Editing or deleting a payment SHALL update balances the same way.

#### Scenario: Immediate application

- **WHEN** a payment is saved
- **THEN** every participant's net balance and the simplified settlement reflect it on the next page load or revalidation, with no intermediate "pending" state visible to the recipient

#### Scenario: Deletion reverses effect

- **WHEN** the payer deletes a previously recorded payment
- **THEN** balances return to what they would have been without that payment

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

### Requirement: Who can record a payment

The system SHALL allow a signed-in viewer to record a payment only when one of these holds: the viewer's user is linked to the "from" participant; or the viewer's user is linked to the "to" participant (the person owed); or the viewer is the event owner and the "from" participant has no linked user (a guest or invited participant). The server SHALL reject every other write and SHALL NOT record a payment from a participant to itself.

#### Scenario: Payer records their own payment

- **WHEN** a viewer linked to participant B records a payment from B to any other participant
- **THEN** the payment is saved

#### Scenario: Recipient records a payment they received

- **WHEN** a viewer linked to participant A, owner or not, records a payment from linked participant B to A
- **THEN** the payment is saved with B as sender, applied to balances immediately, and the viewer as recorder

#### Scenario: Owner records a payment for a guest

- **WHEN** the owner records a payment from guest or invited participant G to participant C, where C is not the owner
- **THEN** the payment is saved with G as sender and the owner as recorder

#### Scenario: Nobody records between two other linked people

- **WHEN** a viewer, owner or not, submits a payment from linked participant B to participant C, where C is not linked to the viewer
- **THEN** the server rejects the write and no payment record is created

#### Scenario: Owner without a linked participant

- **WHEN** the owner has no participant linked to their account on the event and submits a payment from a linked participant B to participant C
- **THEN** the server rejects the write; payments from unlinked participants are still allowed

#### Scenario: Non-owner cannot record for others

- **WHEN** a viewer who is not the owner submits a payment whose "from" and "to" participants are both not linked to their own user, or whose "from" participant is a guest and "to" is not theirs
- **THEN** the server rejects the write and no payment record is created

#### Scenario: Unclaimed viewer opens the payment editor

- **WHEN** an anonymous viewer, or a signed-in viewer who is neither linked to a participant nor the owner, opens the payment editor
- **THEN** the editor prompts them to sign in and claim their participant before they can save

#### Scenario: Owner chooses the sender

- **WHEN** the owner opens the payment editor
- **THEN** the "From" field lists the owner's own participant and every participant the owner may record for, and the "To" field is limited to recipients allowed for the chosen sender

### Requirement: Who can edit or delete a payment

The system SHALL allow editing or deleting a payment only by a viewer linked to its "from" participant, or by the viewer who recorded that payment when the payment, after the edit, still satisfies the recipient or owner rule in "Who can record a payment". The payer can therefore always correct or delete a payment someone else logged as theirs. The sender of an existing payment SHALL NOT change on edit. A payment whose recorder's account was deleted has no recorder, so only its payer can edit or delete it. The server SHALL reject every other edit or delete.

#### Scenario: Payer edits or deletes their own payment

- **WHEN** the viewer is linked to the payment's "from" participant
- **THEN** they can edit the amount, note, or recipient, or delete the record, regardless of who recorded it

#### Scenario: Owner edits a payment they recorded for a guest

- **WHEN** the owner recorded a payment from guest G to C and changes the amount from 2000 to 1500 cents
- **THEN** the payment is updated to exactly 1500 cents and balances reflect the change

#### Scenario: Recipient cannot edit or delete a payer's own record

- **WHEN** linked participant B recorded a payment from B to A, and A's user attempts to edit or delete it
- **THEN** the server rejects the write

#### Scenario: Recipient can fix or the payer can undo a payment the recipient logged

- **WHEN** A recorded a payment from B to A
- **THEN** A can change its amount or note, and B can edit or delete it, but A cannot change its recipient

#### Scenario: Recorder edit cannot leave the recording rules

- **WHEN** the owner recorded a payment from linked participant B to the owner and tries to change the recipient to participant C
- **THEN** the server rejects the edit

#### Scenario: Guest claims their participant later

- **WHEN** the owner recorded a payment from guest G, and G's participant is later linked to a user
- **THEN** that user can edit or delete the payment, and the owner can no longer edit it unless the owner is its recipient

#### Scenario: Unrelated viewer cannot edit

- **WHEN** a viewer who is neither linked to the payment's "from" participant nor the viewer who recorded it attempts to edit or delete it
- **THEN** the server rejects the write

#### Scenario: Recorder's account was deleted

- **WHEN** A recorded a payment from B to A, A's account is deleted, and B's account is still linked to B
- **THEN** B can still edit or delete the payment, no one else can, and the payment's amount and balances are unchanged

#### Scenario: Recorder's account was deleted and the payer is a guest

- **WHEN** A recorded a payment from guest G to A, and A's account is deleted
- **THEN** no one can edit or delete the payment, and its amount and balances are unchanged
