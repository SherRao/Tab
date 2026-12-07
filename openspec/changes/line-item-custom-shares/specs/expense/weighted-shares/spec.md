## MODIFIED Requirements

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

#### Scenario: Line-item shares follow the same rules as total-level shares

- **WHEN** saving shares scoped to a line item
- **THEN** they are validated with the same rules as total-level shares, using the line item's amount as the total
- **AND** a line item of 3000 cents with Alice `amount` 500, Bob `equal`, Carol `equal` is accepted, and Alice consumes 500 cents of it while Bob and Carol consume 1250 cents each

#### Scenario: Per-unit quantity splits sum exactly

- **WHEN** a 3000-cent line item of quantity 3 is split one unit each between Alice, Bob and Carol
- **THEN** the stored weights sum exactly to the item's amount (or to 100%), so strict validation accepts them

#### Scenario: Line-item scope comes from the payload index

- **WHEN** a client scopes a share to a line item
- **THEN** it MUST use `itemIndex` within the submitted items; a raw `lineItemId` or an out-of-range index is rejected

#### Scenario: Equal shares require no validation beyond participant count

- **WHEN** saving an expense with `weightType = 'equal'` shares
- **THEN** `weightValue` MUST be 10000 for all participants in that scope

## ADDED Requirements

### Requirement: Custom weights per line item

The system SHALL let a link holder set Equal, Percent or Amount weights for each assignee of a line item in a "By items" expense, using the same share editor as "As a total" splits.

#### Scenario: Uneven item split

- **WHEN** a link holder opens "Adjust shares" on a $30 wine line item assigned to Alice and Bob, and sets Alice to a fixed $20 and Bob to Equal
- **THEN** the item saves with Alice consuming $20 and Bob $10 of its pre-tax cost
- **AND** tax and tip are allocated by the resulting pre-tax subtotals

#### Scenario: Custom item weights survive an edit

- **WHEN** a link holder reopens an itemized expense with custom item weights and changes only the description
- **THEN** every item's weights are saved back unchanged

### Requirement: Item assignment has one source of truth

The system SHALL read line-item assignees, quantities and weights only from `expense_shares`. Itemized expenses saved before this change SHALL be backfilled so their balances do not change.

#### Scenario: Backfill preserves balances

- **WHEN** the backfill migration runs on an event with itemized expenses that have no item-level `expense_shares`
- **THEN** every participant's net balance is identical, to the cent, before and after

#### Scenario: Editor and receipt list agree with the ledger

- **WHEN** an itemized expense is shown in the receipt list and opened in the editor
- **THEN** the assignees and weights shown are the ones the ledger used to compute balances

### Requirement: Per-person weight shown in the breakdown

The system SHALL show each person's weight type (Equal, a percent, or a fixed amount) next to their share in the balance breakdown, for both total-level and line-item splits.

#### Scenario: Custom split visible after saving

- **WHEN** an expense splits Alice $10 fixed and Bob and Carol Equal
- **THEN** Alice's breakdown row shows the fixed amount and Bob's and Carol's show Equal
