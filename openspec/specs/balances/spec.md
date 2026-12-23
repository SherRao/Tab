# balances Specification

## Purpose

Derives each participant's net balance from recorded expenses and presents a settlement that clears all debts: by default a simplified settlement (the minimum set of transfers), or, when the event's owner turns simplified payments off, direct transfers between the people who owe each other.

## Requirements

### Requirement: Net balance derivation

The system SHALL compute each participant's net balance as total paid on expenses minus total consumed, plus payments sent minus payments received, where consumed includes allocated line-item costs plus proportional tax and tip. Net balances SHALL be derived from stored facts on demand, never stored as authoritative data.

#### Scenario: Single expense balance

- **WHEN** A paid $90 for lunch and dinner, consuming $40 of it, and no other expenses or payments exist
- **THEN** A's net balance is +$50

#### Scenario: Balances sum to zero

- **WHEN** any set of expenses and payments exists
- **THEN** the sum of all participants' net balances is exactly zero, because every split assigns its leftover cents to someone

#### Scenario: Recompute after change

- **WHEN** an expense or payment is added, edited, or deleted
- **THEN** balances and settlements reflect the change immediately

#### Scenario: Payment reduces debt

- **WHEN** A's net is +$30 and B's net is -$30, and B records a $30 payment to A
- **THEN** both nets are $0 and the settle-up view shows no suggested transfers

### Requirement: Debt simplification

When the event's simplified-payments setting is on, the system SHALL present a simplified settlement using greedy min-cash-flow (repeatedly matching the largest creditor against the largest debtor), producing at most n−1 transfers where n is the number of participants with non-zero balances.

#### Scenario: Chain cancellation

- **WHEN** simplified payments is on, and A owes B $10 and B owes C $10
- **THEN** the settlement shows a single transfer: A pays C $10

#### Scenario: Multiple debts collapse

- **WHEN** simplified payments is on, and A owes B $10, C owes B $15, and D owes B $5 at an event
- **THEN** the settlement shows three transfers directly to B and B owes nothing to anyone

#### Scenario: Settled event

- **WHEN** every participant's net balance is zero
- **THEN** the settlement view shows "all settled" with no transfers, whichever way the setting is set

### Requirement: Simplified payments setting

Each event SHALL have a simplified-payments setting that is on by default. It applies to everyone viewing the event and is saved with the event.

#### Scenario: New event defaults to on

- **WHEN** a user creates an event
- **THEN** simplified payments is on and settle-up shows the simplified settlement

#### Scenario: Existing events keep current behavior

- **WHEN** an event created before this setting existed is viewed
- **THEN** simplified payments is on and its suggested transfers are unchanged

#### Scenario: Setting is visible to all viewers

- **WHEN** anyone, signed in or not, views an event
- **THEN** the settle-up section shows whether simplified payments is on or off

### Requirement: Only the owner changes the simplified payments setting

The system SHALL let only the event owner turn simplified payments on or off, from the event's settings page. Any other request to change it SHALL leave the setting unchanged. Settle-up SHALL show the current mode to every viewer, including the owner, without a control to change it.

#### Scenario: Owner turns simplification off

- **WHEN** the event owner turns simplified payments off on the settings page and saves
- **THEN** the setting is saved and every viewer's settle-up shows the direct settlement

#### Scenario: Non-owner cannot change the setting

- **WHEN** a signed-in user who is not the owner tries to change the setting
- **THEN** the setting is unchanged and the event page shows an error saying only the owner can change it

#### Scenario: Event page has no control

- **WHEN** anyone, including the owner, views the event
- **THEN** the settle-up section shows the current mode without a control to change it

### Requirement: Direct settlement

When simplified payments is off, the system SHALL suggest transfers only between pairs who have a direct debt: for each pair, what each owes the other for receipts the other paid, minus payments between them, netted into at most one transfer. Debts SHALL NOT be routed through a third participant.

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

### Requirement: Direct settlement cancels loops

When simplified payments is off and the pairwise debts form a loop (A owes B, B owes C, C owes A), the system SHALL reduce every debt in the loop by the loop's smallest debt, repeating until no loop remains. This SHALL only reduce or remove existing pairwise debts, never add a transfer between people without a direct debt, and SHALL leave net balances unchanged.

#### Scenario: Settled after paying a simplified suggestion

- **WHEN** B paid $10.00 for A and C paid $10.00 for B, A pays C $10.00 as simplified mode suggested, and the owner then turns simplified payments off
- **THEN** every net balance is zero and the settlement shows "all settled" with no transfers, not a loop of A pays B, B pays C, C pays A

#### Scenario: A partial loop is reduced by its smallest debt

- **WHEN** simplified payments is off and, after pair netting, A owes B $10.00, B owes C $6.00, and C owes A $4.00
- **THEN** the loop is reduced by $4.00 and the settlement shows A pays B $6.00 and B pays C $2.00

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

- **WHEN** net balances are Alice +$20, Bob +$10, Carol −$5, Dave −$25
- **THEN** simplification produces three transfers: Dave pays Alice $20, Dave pays Bob $5, and Carol pays Bob $5

### Requirement: Rounding stays fair across a tab

When an amount does not divide into whole cents, each person SHALL get their exact share rounded down or up, and the spare cents SHALL go to those whose rounded shares so far are furthest below their exact shares across the tab. Ties SHALL go to whoever is listed first on the tab. Receipts SHALL be counted in the order they were entered.

#### Scenario: Spare cents do not pile up across receipts

- **WHEN** Alice, Bob, and Carol, listed in that order, have equal "As a total" receipts of 10000 and 12406 cents, entered in that order
- **THEN** they consume 7469, 7469, and 7468 cents

#### Scenario: Line items and tax on one receipt

- **WHEN** an itemized receipt has one 1000-cent item shared by Alice, Bob, and Carol and 100 cents of tax
- **THEN** they consume 367, 367, and 366 cents

#### Scenario: A discount gap

- **WHEN** an itemized receipt has lines of 100 cents (Alice), 100 (Bob), and 200 (Carol) and a total of 299
- **THEN** they consume 75, 75, and 149 cents

#### Scenario: Editing keeps a receipt's place

- **WHEN** the first of two receipts is edited without changing its amounts or who shares it
- **THEN** every person consumes the same cents as before

#### Scenario: A single split is unchanged

- **WHEN** a tab's only receipt is 1000 cents split equally among Alice, Bob, and Carol
- **THEN** they consume 334, 333, and 333 cents

### Requirement: Every view uses the same rounding

Balances, each person's breakdown, who bears costs no line accounts for, the tab list, and both settlement modes SHALL assign the same cents.

#### Scenario: Breakdown and direct settlement agree with balances

- **WHEN** a tab has several receipts with spare cents
- **THEN** each person's breakdown lines, tax, tip, and other shares sum to what they consumed, and their direct transfers sum to their net balance
