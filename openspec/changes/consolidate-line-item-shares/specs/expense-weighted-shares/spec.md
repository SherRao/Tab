## ADDED Requirements

### Requirement: One record for line-item assignments

The system SHALL keep a "By items" expense's line-item assignees and per-unit quantities only in its item-level shares. The balances, the unassigned-item warnings, the receipt list, the balance breakdown, and the expense editor SHALL all read assignments from that one record, so they never disagree about who had an item.

#### Scenario: Receipt and balances name the same people

- **WHEN** an itemized expense assigns "Tacos" ($24.00) to Alice and Bob
- **THEN** the receipt list shows Alice and Bob on "Tacos"
- **AND** the balances charge Alice 2400/2 = 1200 cents and Bob 1200 cents for it, and nobody else anything

#### Scenario: Editing round-trips quantities

- **WHEN** an itemized expense has "Beers" with quantity 3, Alice assigned 2 units and Bob 1
- **AND** a link holder opens it in the editor and saves after changing only the description
- **THEN** the editor showed Alice 2 and Bob 1, and the saved shares still give Alice 2 units and Bob 1

#### Scenario: Assignee with no units is charged nothing and shown with none

- **WHEN** an itemized expense has "Beers" ($9.00) with quantity 3, Alice assigned 3 units, and Bob assigned with no unit count
- **THEN** Alice consumes 900 cents and Bob 0 cents of it
- **AND** reopening the expense shows Bob with no units, not 1

### Requirement: Per-unit splits store their quantities

When a line item has a quantity and its assignees' unit counts are set, the system SHALL store each assignee's unit count with their item-level share alongside the weight the ledger uses, and SHALL divide the item's cost by those weights to the exact cent.

#### Scenario: Three equal units with a rounding remainder

- **WHEN** a $10.00 line item has quantity 3, with Alice, Bob, and Carol (listed in that order) assigned 1 unit each
- **THEN** each share stores quantity 1
- **AND** Alice consumes 334 cents and Bob and Carol 333 cents each, summing to exactly 1000 cents

#### Scenario: Line without a quantity

- **WHEN** a line item has no quantity and is assigned to Alice and Bob
- **THEN** their item-level shares are equal and carry no quantity

### Requirement: Legacy itemized expenses use item-level shares

Itemized expenses recorded before item-level shares existed, or recorded with only total-level shares, SHALL be converted once to item-level shares built from their recorded line-item assignees and quantities, using the same rule as a new save. Afterwards their balances SHALL match those of the same expense entered today.

#### Scenario: Expense recorded before item-level shares

- **WHEN** an itemized expense recorded before item-level shares existed assigned "Wine" ($30.00) to Alice and Bob with no quantity
- **THEN** after conversion it has equal item-level shares for Alice and Bob on "Wine", each consuming 1500 cents
- **AND** the unassigned-item warnings no longer list "Wine"

#### Scenario: Expense with only total-level shares on an itemized split

- **WHEN** an itemized expense has total-level shares for every participant and recorded assignees of Alice only on "Salad" ($12.00)
- **THEN** after conversion its total-level shares are removed and Alice alone consumes the 1200 cents for "Salad"

#### Scenario: Per-unit expense saved before units were stored

- **WHEN** an itemized expense saved before this change has "Beers" ($9.00, quantity 3) split as Alice 2 units, Bob 1, and Carol with none, stored as weights only
- **THEN** after conversion reopening it shows Alice 2, Bob 1, and Carol 0 units
- **AND** Alice still consumes 600 cents, Bob 300, and Carol 0, before and after saving it again unchanged

#### Scenario: Unaffected expenses keep their balances

- **WHEN** an expense already has item-level shares, or is an "As a total" expense
- **THEN** the conversion leaves its weights and every participant's balance unchanged to the cent
