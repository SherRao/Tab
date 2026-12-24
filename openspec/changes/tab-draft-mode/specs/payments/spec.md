# Spec Delta

## MODIFIED Requirements

### Requirement: Record a payment

The system SHALL allow an authorized viewer (see "Who can record a payment") to record a payment on an event that isn't a draft (see `tab-draft`), capturing the sender, recipient, amount in the currency's minor unit, an optional note of up to 200 characters, the user who recorded it, and a creation timestamp. The amount MAY be any positive value up to 100,000,000 minor units, including one that does not exactly match a suggested transfer.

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

#### Scenario: Draft tab
- **WHEN** someone who could otherwise record it, including the payer or the owner, submits a new payment on a draft tab
- **THEN** the server rejects it, no payment is created, and they are told the tab isn't ready for payments
