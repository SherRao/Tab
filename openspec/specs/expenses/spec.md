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

### Requirement: Total filled from line items

While the expense editor's total is empty, it SHALL be filled with the line items plus tax and tip, and SHALL follow them as they change. Tax and tip SHALL count even before any line item has an amount, and the total SHALL stay empty while there is nothing to add up. The filled total SHALL remain editable. A total the user typed, or one the expense already had when the editor opened, SHALL NOT be changed. A total the user empties SHALL be filled again once they leave the field.

#### Scenario: Total follows the lines

- **WHEN** a link holder leaves the total empty, enters lines of $24 and $8, then a $2.56 tax
- **THEN** the total reads 32.00 after the lines and 34.56 after the tax

#### Scenario: Tax and tip without line amounts

- **WHEN** a link holder leaves the total and line items empty and enters a $1 tax and a $2 tip
- **THEN** the total reads 3.00

#### Scenario: Typed total that matches the sum is kept

- **WHEN** the total was filled with 10.00, the link holder types 10.00 into it, and then adds a $20 line
- **THEN** the total still reads 10.00

#### Scenario: Emptied total is filled again

- **WHEN** a link holder empties the total of an expense with a $24 line and leaves the field
- **THEN** the total reads 24.00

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

### Requirement: Optional purchase date and time

The system SHALL let a signed-in link holder give an expense an optional calendar date and, once a date is set, an optional time of day, when creating or editing it. Both SHALL start blank on a new expense, except that one drafted from a scan SHALL start with the date and time read from the receipt, when they were read. They SHALL be stored separately from the time the expense was entered, which editing SHALL NOT change.

#### Scenario: Date and time

- **WHEN** a link holder saves a receipt dated July 4, 2026 at 19:42
- **THEN** both are stored, and reopening the receipt in the editor shows the same date and time

#### Scenario: Date alone

- **WHEN** a link holder saves a receipt with a date and no time
- **THEN** the receipt is saved with that date and no time

#### Scenario: Left blank

- **WHEN** a link holder saves a receipt without touching the date or time
- **THEN** the receipt is saved undated

#### Scenario: Read from a scan

- **WHEN** a scan reads the receipt's date and time
- **THEN** the editor opens with both filled in, and the user can change or clear them before saving

#### Scenario: Not read from a scan

- **WHEN** a scan doesn't read a date it can use
- **THEN** the editor opens with both blank

#### Scenario: Time needs a date

- **WHEN** the date is blank
- **THEN** the time input is disabled

#### Scenario: Clearing the date

- **WHEN** a link holder clears the date of a receipt that has a date and a time, and saves
- **THEN** the receipt has neither

#### Scenario: Correcting the date

- **WHEN** a link holder retypes the day or month of a receipt that has a date and a time
- **THEN** the time is kept

#### Scenario: Outside the tab's dates

- **WHEN** a link holder dates a receipt before the tab's own start day
- **THEN** it is saved without a warning

### Requirement: Incomplete dates and times are not dropped

The expense editor SHALL block saving when the date or time is partly filled in or is not a real date or time, with a message that names the field. It SHALL NOT save the receipt as if the field were blank. The server SHALL refuse an invalid date or time, or a time without a date, and save nothing.

#### Scenario: Half-entered date

- **WHEN** a link holder enters a month and day with no year and saves
- **THEN** nothing is saved and the editor asks for a valid date

#### Scenario: Two-digit year

- **WHEN** a link holder enters the year as 26, which the browser reads as the year 0026, and saves
- **THEN** nothing is saved and the editor asks for a valid date

#### Scenario: Half-entered time

- **WHEN** a link holder sets a date, enters an hour with no minutes, and saves
- **THEN** nothing is saved and the editor asks for a valid time

#### Scenario: Time without a date sent to the server

- **WHEN** a save request carries a time and no date
- **THEN** the server refuses it and nothing is saved

### Requirement: Purchase date on the receipt card

The event page SHALL show a dated receipt's date, and its time when set, with the payer and split mode. The date and time SHALL appear exactly as entered for every viewer, whatever their time zone. An undated receipt SHALL show no date and no placeholder.

#### Scenario: Date and time shown

- **WHEN** anyone opens a tab with a receipt dated July 4, 2026 at 19:42
- **THEN** its card shows "Jul 4, 2026, 7:42 PM" after the payer and split mode

#### Scenario: Date alone shown

- **WHEN** a receipt has a date and no time
- **THEN** its card shows "Jul 4, 2026" and no time

#### Scenario: Viewer in another time zone

- **WHEN** viewers in Tokyo and Toronto open the same tab
- **THEN** both see the same date and time on the receipt

#### Scenario: Undated receipt

- **WHEN** a receipt has no date
- **THEN** its card shows only the payer and split mode

### Requirement: Receipts are listed by when they happened

The event page SHALL list receipts oldest first by purchase date and time. A receipt with a date and no time SHALL count as the start of that day. An undated receipt SHALL be placed by when it was entered, in UTC. Receipts that tie SHALL keep the order they were entered. A participant's share-by-receipt breakdown SHALL use the same order.

#### Scenario: Late entry

- **WHEN** Tuesday's dinner is entered after Wednesday's lunch, and both are dated
- **THEN** the dinner is listed first

#### Scenario: Same day

- **WHEN** three receipts share a date, with times 19:42, 08:15, and none
- **THEN** they are listed as the untimed one, 08:15, then 19:42

#### Scenario: Dated and undated together

- **WHEN** an undated receipt was entered on July 5 and another receipt is dated July 4
- **THEN** the July 4 receipt is listed first

#### Scenario: Tie

- **WHEN** two receipts have the same date and no time
- **THEN** the one entered first is listed first

#### Scenario: No dates

- **WHEN** no receipt on the tab has a date
- **THEN** receipts are listed in the order they were entered

### Requirement: Purchase dates never affect money

Setting, changing, or clearing a purchase date or time SHALL NOT change any balance, share, or suggested payment, even when it reorders receipts.

#### Scenario: Reordering keeps the remainder cents

- **WHEN** a tab with Alice, Bob, and Carol, added in that order, has two equal "As a total" receipts of 1000 cents and 500 cents, both paid by Alice, and the second is dated before the first
- **THEN** Alice still consumes 501 cents (334 + 167), Bob 500 (333 + 167), and Carol 499 (333 + 166), and the suggested payments to Alice are still 500 from Bob and 499 from Carol

### Requirement: Receipt lines show who had them in color

On a tab's receipts, each person assigned to a line SHALL be named on that line with their color on that tab behind the name. The text SHALL have a contrast of at least 4.5:1 against that color. Assistive technology SHALL read the names separately, not run together.

#### Scenario: Shared line

- **WHEN** a line is assigned to Dev and Sam
- **THEN** the line names both, each in the same color as their picture or initial in the balances list

#### Scenario: Preset picture

- **WHEN** someone who chose a preset picture is assigned to a line
- **THEN** their picture is unchanged and their name still shows in their color

#### Scenario: Unassigned line

- **WHEN** nobody is assigned to a line
- **THEN** the line shows no names
