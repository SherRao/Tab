## ADDED Requirements

### Requirement: Group-aware net balance derivation

The system SHALL compute `paid − consumed` for each participant, using `expense_shares` to resolve participant sets and weights, with live group resolution.

#### Scenario: Single group expense contributes to balances

- **WHEN** Dana paid a $30 expense whose `expense_shares` row references group "Car A" (Alice, Bob) at equal weight
- **AND** no other expenses exist in the event
- **THEN** Dana's net is +$30, Alice's is −$15, Bob's is −$15, and every other participant's is $0
- **AND** balances sum to zero

#### Scenario: Live group membership change updates past balances

- **WHEN** Dana paid a $30 "As a total" expense split equally across group "Car A" (Alice, Bob)
- **AND** later Carol is added to "Car A"
- **THEN** recomputing balances includes Carol: Alice, Bob, and Carol are each −$10 and Dana is +$30

#### Scenario: Mixed share types in one expense

- **WHEN** an "As a total" expense of $100 has Carol ($40 fixed), Alice (60%), Bob (40%)
- **THEN** Carol consumes $40, and the remaining $60 splits 60/40: Alice $36, Bob $24
- **AND** total consumption equals the expense total
- **AND** percent shares are never mixed with equal shares (see `expense-weighted-shares` validation)

#### Scenario: Itemized expense with line-level shares

- **WHEN** an itemized expense has line item A shared by Alice+Bob, line item B by Carol
- **THEN** Alice and Bob consume from A only; Carol consumes from B only; tax/tip allocated by pre-tax subtotals

### Requirement: Simplify debts with share-scoped balances

The system SHALL apply the greedy min-cash-flow simplification to balances derived from `expense_shares`.

#### Scenario: Simplify after even expense with custom shares

- **WHEN** net balances after an expense are Alice +$30, Bob −$18, Carol −$12
- **THEN** simplification produces transfers: Bob pays Alice $18, Carol pays Alice $12

#### Scenario: Multiple debts after mixed expenses

- **WHEN** net balances are Alice +$20, Bob +$10, Carol −$15, Dave −$25
- **THEN** simplification produces at most three transfers that settle every balance
