# expenses Specification

## Purpose

Defines how expenses are entered as itemized receipts and how consumption is assigned to participants. Supports two split modes (itemized and even, both driven by weighted shares), tax/tip allocation, and reconciliation validation against the receipt total.

## Requirements

### Requirement: Expense entry with line items

The system SHALL allow recording an expense with a payer, a total above zero, an optional description, tax, and tip, and line items, each with an amount. The payer and total SHALL be required. Line items SHALL be optional; one given an amount but no name SHALL be saved as "Item", and one with neither SHALL be dropped. A new expense SHALL start with one blank line item. Its payer SHALL start as the signed-in viewer's own participant on the tab when the viewer is one, and as no payer selected otherwise; the payer remains editable.

#### Scenario: Record itemized lunch

- **WHEN** a link holder records an expense with payer "A", line items ("Tacos" $24, "Guacamole" $8), tax $2.56, tip $6, total $40.56
- **THEN** the expense is stored with all line items and amounts and appears in the event's expense list

#### Scenario: Only a total

- **WHEN** a link holder records a $90.00 "As a total" expense with a payer and no line items
- **THEN** the expense is saved

#### Scenario: Total missing or zero

- **WHEN** a link holder saves with the total blank or 0
- **THEN** nothing is saved and the editor asks for a valid total

### Requirement: Line item assignment

The system SHALL allow each line item to be assigned to one or more participants who consumed it, with the item's cost divided equally among assignees unless their units are set (see "Per-unit splits store their quantities" in the `expense-weighted-shares` capability).

#### Scenario: Shared appetizer

- **WHEN** a $30 line item is assigned to participants A and B
- **THEN** each is charged $15 of that item's pre-tax cost

### Requirement: Costs nobody is assigned

A cost with nobody assigned to it SHALL be split equally among everyone on the event at the time balances are computed, so the expense always adds up to its total. This covers a line item with no assignees, an "As a total" expense saved with nobody selected, and tax, tip, or any other difference on an itemized expense whose items charge nobody. The editor, before saving, and the event page, afterward, SHALL warn about line items with no assignees. The warning SHALL NOT block saving.

#### Scenario: Unassigned line item

- **WHEN** an itemized expense has a $10.00 line item with no assignees on an event with Alice, Bob, and Carol, listed in that order
- **THEN** it can be saved, Alice consumes 334 cents of it and Bob and Carol 333 each, and the event page warns that the item is split equally among everyone

#### Scenario: Assigning the item clears the warning

- **WHEN** a link holder edits that expense and assigns the item to Bob
- **THEN** Bob alone consumes 1000 cents and the warning is gone

### Requirement: Tax and tip allocation

For `itemized` expenses, the system SHALL allocate tax, tip, and any other difference between the total and the line items proportionally to each participant's pre-tax subtotal of consumed items, computed automatically without per-item tax entry. For `even` expenses, tax and tip are part of the total divided by the shares, so each participant carries them in proportion to their share.

#### Scenario: Proportional allocation

- **WHEN** A consumed $60 pre-tax and B consumed $30 pre-tax on an itemized expense with $9 tax
- **THEN** A is allocated $6 of tax and B is allocated $3

#### Scenario: Tax follows share weights in even mode

- **WHEN** an "As a total" expense of $100 including $9 tax is split 60% / 40%
- **THEN** the participants consume $60 and $40, so they carry $5.40 and $3.60 of the tax

### Requirement: Typed amounts are read exactly or rejected

The expense editor SHALL read a comma in a typed amount or percentage only as a thousands separator, between groups of three digits before the decimal point; any other comma makes the value unreadable. A blank line amount, tax, or tip SHALL count as 0. An unreadable line amount, tax, tip, or total SHALL block the save with a message that identifies the field, and SHALL NOT be saved as 0.

#### Scenario: Thousands separator

- **WHEN** a link holder saves a line amount of `1,250` on a CAD tab
- **THEN** the line is stored as 125000 cents

#### Scenario: Decimal comma

- **WHEN** a link holder enters `12,50` as the second line's amount and saves
- **THEN** nothing is saved and the message names line 2

#### Scenario: Unreadable tax or tip

- **WHEN** a link holder enters `abc` as tax or tip and saves
- **THEN** nothing is saved and the message names that field

### Requirement: Total reconciliation

For "By items" expenses, the editor SHALL compare the sum of line items plus tax plus tip against the entered total and warn when they do not match.

#### Scenario: Totals match

- **WHEN** line items ($32) + tax ($2.56) + tip ($6) = entered total ($40.56)
- **THEN** the expense saves without warnings

#### Scenario: Totals mismatch

- **WHEN** line items + tax + tip differ from the entered total by a non-zero amount
- **THEN** the system displays a warning showing the discrepancy; the user may still save

### Requirement: Expense editing and deletion

The system SHALL allow the event's owner and anyone linked to a participant (see "Access tiers" in `events`) to edit or delete an expense; balances SHALL reflect the change immediately. Other viewers SHALL NOT be offered add, edit, or delete controls on the event page. A signed-out visitor who opens the new-expense or edit-expense page SHALL be sent to sign in and returned to that page afterward, and a signed-in user who may not write SHALL be sent to the event page.

#### Scenario: Delete an expense

- **WHEN** a link holder deletes an expense
- **THEN** it no longer appears in the event and balances are recomputed without it

#### Scenario: Edit expense updates shares

- **WHEN** a link holder edits an expense and changes participant shares
- **THEN** `expense_shares` rows are replaced with new values and balances recompute

#### Scenario: Unrelated edit keeps custom shares

- **WHEN** a link holder opens an "As a total" expense with custom percent or amount shares and changes only its description
- **THEN** every share is saved back with its original weight type and value

#### Scenario: Signed-out viewer sees no edit or delete

- **WHEN** a signed-out viewer opens an event with receipts
- **THEN** each receipt is shown without Edit or Delete controls

#### Scenario: Signed-out visitor opens the expense editor

- **WHEN** a signed-out visitor opens `/e/[token]/expenses/new` or `/e/[token]/expenses/[id]/edit`
- **THEN** they are sent to sign in and, after signing in, returned to that page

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
