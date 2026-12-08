## REMOVED Requirements

### Requirement: Split modes

**Reason**: The `group` mode is gone, and `even` no longer divides equally among a participant ID array. Replaced by "Split modes by shares" below, which reads every split from `expense_shares`.

**Migration**: Existing `group` expenses migrate to `even` with an equal total-level share for every event participant; existing `even` expenses migrate their participant IDs to equal total-level shares.

## ADDED Requirements

### Requirement: Split modes by shares

The system SHALL support two split modes per expense: `itemized` ("By items": each line item split among its own assignees) and `even` ("As a total": the entire expense, including tax and tip, divided among chosen participants or groups according to their weighted shares). Both modes read participant sets and weights from `expense_shares` (see the `expense-weighted-shares` capability).

#### Scenario: Even mode ignores line items

- **WHEN** an expense uses `even` mode for 3 participants with equal shares and total $90
- **THEN** each participant's consumption is exactly $30

#### Scenario: Everyone equally replaces group mode

- **WHEN** an "As a total" expense selects every event participant at equal weight
- **THEN** each participant's consumption equals their equal share of the entire expense total, regardless of any line items

#### Scenario: Even mode uses shares for division

- **WHEN** an expense uses `even` mode with 3 participants having shares (equal / equal / $40 fixed) on a $100 total
- **THEN** the $40 participant consumes $40 and the other two consume $30 each, computed from their `expense_shares` rows

#### Scenario: Itemized mode uses line-item shares

- **WHEN** an expense uses `itemized` mode with multiple line items
- **THEN** each line item's cost is divided among the shares scoped to that line item

#### Scenario: Group mode removed

- **WHEN** an expense previously used `splitMode: "group"`
- **THEN** it is migrated to `splitMode: "even"` with equal shares for all event participants

## MODIFIED Requirements

### Requirement: Tax and tip allocation

For `itemized` expenses, the system SHALL allocate tax, tip, and any other difference between the total and the line items proportionally to each participant's pre-tax subtotal of consumed items, computed automatically without per-item tax entry. For `even` expenses, tax and tip are part of the total divided by the shares, so each participant carries them in proportion to their share.

#### Scenario: Proportional allocation

- **WHEN** A consumed $60 pre-tax and B consumed $30 pre-tax on an itemized expense with $9 tax
- **THEN** A is allocated $6 of tax and B is allocated $3

#### Scenario: Tax follows share weights in even mode

- **WHEN** an "As a total" expense of $100 including $9 tax is split 60% / 40%
- **THEN** the participants consume $60 and $40, so they carry $5.40 and $3.60 of the tax

### Requirement: Expense editing and deletion

The system SHALL allow any link holder to edit or delete an expense; balances SHALL reflect the change immediately.

#### Scenario: Delete an expense

- **WHEN** a link holder deletes an expense
- **THEN** it no longer appears in the event and balances are recomputed without it

#### Scenario: Edit expense updates shares

- **WHEN** a link holder edits an expense and changes participant shares
- **THEN** `expense_shares` rows are replaced with new values and balances recompute

#### Scenario: Unrelated edit keeps custom shares

- **WHEN** a link holder opens an "As a total" expense with custom percent or amount shares and changes only its description
- **THEN** every share is saved back with its original weight type and value
