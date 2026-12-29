# Spec Delta

## MODIFIED Requirements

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
