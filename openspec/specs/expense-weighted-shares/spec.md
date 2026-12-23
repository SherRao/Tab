# expense-weighted-shares Specification

## Purpose
Stores every split, of one line item or a whole expense, as weighted shares (`equal`, `percent`, or `amount`) in a single `expense_shares` table, and defines how the ledger turns them into exact amounts. Examples use a two-decimal currency.

## Requirements

### Requirement: Expense shares storage

The system SHALL store split weights for each expense in an `expense_shares` table, with one row per participant or group per scope (line item or whole expense).

#### Scenario: Save expense with equal shares at total level

- **WHEN** a link holder creates an "As a total" expense for 4 participants with equal split
- **THEN** 4 rows are inserted into `expense_shares` with `lineItemId = NULL`, `weightType = 'equal'`, `weightValue = 10000`

#### Scenario: Save expense with percent shares at total level

- **WHEN** a link holder creates an "As a total" expense with custom percentages (Alice 60%, Bob 40%)
- **THEN** 2 rows are inserted with `weightType = 'percent'`, `weightValue = 6000` and `4000` (basis points)

#### Scenario: Save expense with amount shares at total level

- **WHEN** a link holder creates an "As a total" expense with exact amounts (Alice $40, Bob $20.56)
- **THEN** 2 rows are inserted with `weightType = 'amount'`, `weightValue = 4000` and `2056` (cents)

#### Scenario: Save itemized expense with line-level shares

- **WHEN** a link holder creates a "By items" expense with 2 line items, each assigned to different participants
- **THEN** rows are inserted with `lineItemId` set to each line item's ID, `weightType = 'equal'`

### Requirement: Weight types and validation

The system SHALL validate that shares are internally consistent, using one rule set (`src/lib/share-rules.ts`) in both the expense editor and the save/update actions, so the editor never offers a split the server rejects. The rules follow how the ledger spends a total: fixed amounts come off the top, and percent or equal shares split whatever remains.

#### Scenario: Fixed amounts may not exceed the total

- **WHEN** saving an expense whose total-level `amount` shares sum to more than `totalCents`
- **THEN** the save is rejected

#### Scenario: Fixed amounts with the rest split equally

- **WHEN** an expense of 4000 cents has total-level shares Alice `amount` 1000, Bob `equal`, Carol `equal`
- **THEN** the save is accepted
- **AND** Alice consumes 1000 cents and Bob and Carol consume 1500 cents each

#### Scenario: Percent shares must sum to 100% of the remainder

- **WHEN** saving an expense with total-level `percent` shares
- **THEN** their `weightValue` sum MUST equal 10000 basis points, as a split of whatever any total-level `amount` shares leave
- **AND** if not, the save is rejected

#### Scenario: Percent and equal shares cannot be mixed

- **WHEN** saving an expense whose total-level shares include both `percent` and `equal` weights
- **THEN** the save is rejected, because the ledger weighs an equal share as a full 100% and the split would not mean what it says

#### Scenario: Fixed amounts alone must cover the total

- **WHEN** saving an expense whose total-level shares are all `amount`
- **THEN** their sum MUST equal `totalCents`
- **AND** if not, the save is rejected

#### Scenario: Line-item shares are proportional

- **WHEN** saving shares scoped to a line item
- **THEN** they MUST all share one weight type, either `equal` or `percent` (no `amount`), and carry a positive total weight
- **AND** percents are not held to exactly 10000, because per-unit splits round (3333 × 3 = 9999) and the ledger reads them proportionally

#### Scenario: Line-item scope comes from the payload index

- **WHEN** a client scopes a share to a line item
- **THEN** it MUST use `itemIndex` within the submitted items; a raw `lineItemId` or an out-of-range index is rejected

#### Scenario: Equal shares weigh the same

- **WHEN** an expense has `weightType = 'equal'` shares in a scope
- **THEN** everyone they resolve to counts once at the same weight, whatever `weightValue` holds (the editor stores 10000)

### Requirement: Ledger computation from shares

The system SHALL compute consumption using `expense_shares` as the single source of truth for participant sets and weights.

#### Scenario: Equal shares at total level divide total equally

- **WHEN** an expense has `totalCents = 9000` and 3 `expense_shares` rows with `weightType = 'equal'`, `lineItemId = NULL`
- **THEN** each participant's consumed share is 3000 cents

#### Scenario: Percent shares divide proportionally

- **WHEN** an expense has `totalCents = 9000` and shares with weights 6000 and 4000 basis points
- **THEN** consumed shares are 5400 and 3600 cents (rounding is carried across the tab; see `balances`)

#### Scenario: Amount shares assign exact cents

- **WHEN** an expense with `totalCents = 6056` has shares with `weightType = 'amount'` values 4000 and 2056
- **THEN** consumed shares are exactly 4000 and 2056 cents

#### Scenario: Line-item shares only affect assigned line items

- **WHEN** an itemized expense has line item A with shares for Alice+Bob, and line item B with shares for Carol
- **THEN** Alice and Bob consume from line item A only; Carol consumes from line item B only

### Requirement: Tax and tip allocation with shares

For itemized expenses, the system SHALL allocate tax and tip proportionally to each participant's pre-tax subtotal across the line items. For "As a total" expenses, tax and tip are already inside the total the shares divide, so the system SHALL NOT allocate them separately.

#### Scenario: Tax inside a whole-expense split

- **WHEN** an "As a total" expense has `totalCents = 9900`, of which 900 is tax, and shares of 60% and 40%
- **THEN** the participants consume 5940 and 3960 cents, and nothing is added for tax

#### Scenario: Tax allocated by line-item weights

- **WHEN** an itemized expense has $60.00 of items for Alice, $30.00 for Bob, and $9.00 tax
- **THEN** Alice is allocated 600 cents of the tax and Bob 300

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

#### Scenario: More units than the line has

- **WHEN** a save gives an assignee more units than the line item's quantity, or a quantity that is negative or not a whole number
- **THEN** the save is rejected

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
