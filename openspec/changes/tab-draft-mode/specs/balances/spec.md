# Spec Delta

## MODIFIED Requirements

### Requirement: Debt simplification

When the event's simplified-payments setting is on, the system SHALL present, except on a draft (see `tab-draft`), a simplified settlement using greedy min-cash-flow (repeatedly matching the largest creditor against the largest debtor), producing at most n−1 transfers where n is the number of participants with non-zero balances.

#### Scenario: Chain cancellation

- **WHEN** simplified payments is on, and A owes B $10 and B owes C $10
- **THEN** the settlement shows a single transfer: A pays C $10

#### Scenario: Multiple debts collapse

- **WHEN** simplified payments is on, and A owes B $10, C owes B $15, and D owes B $5 at an event
- **THEN** the settlement shows three transfers directly to B and B owes nothing to anyone

#### Scenario: Settled event

- **WHEN** every participant's net balance is zero
- **THEN** the settlement view shows "all settled" with no transfers, whichever way the setting is set

### Requirement: Direct settlement

When simplified payments is off, the system SHALL, except on a draft (see `tab-draft`), suggest transfers only between pairs who have a direct debt: for each pair, what each owes the other for receipts the other paid, minus payments between them, netted into at most one transfer. Debts SHALL NOT be routed through a third participant.

#### Scenario: Chain is not collapsed

- **WHEN** simplified payments is off, B paid $10.00 for something only A consumed, and C paid $10.00 for something only B consumed
- **THEN** the settlement shows two transfers: A pays B $10.00 and B pays C $10.00

#### Scenario: Mutual debts net within a pair

- **WHEN** simplified payments is off, A owes B $10.00 for one receipt and B owes A $4.00 for another
- **THEN** the settlement shows one transfer: A pays B $6.00

#### Scenario: Rounding remainder stays with the consumer who got it

- **WHEN** simplified payments is off and B pays a $10.00 receipt split equally among A, B, and C (shares of $3.34, $3.33, and $3.33, with A listed first)
- **THEN** the settlement shows A pays B $3.34 and C pays B $3.33, and B's net balance is +$6.67

#### Scenario: Payment reduces the pair's debt

- **WHEN** simplified payments is off, A owes B $10.00 directly, and A records a $4.00 payment to B
- **THEN** the settlement shows A pays B $6.00

#### Scenario: Payment to someone not owed directly

- **WHEN** simplified payments is off, A owes nobody directly, and A records a $5.00 payment to C
- **THEN** the settlement shows C pays A $5.00

#### Scenario: Net balances match simplified mode

- **WHEN** the same expenses and payments are viewed with simplified payments on and then off
- **THEN** every participant's net balance is identical, and in each mode the transfers into and out of each participant sum to that participant's net balance in cents
