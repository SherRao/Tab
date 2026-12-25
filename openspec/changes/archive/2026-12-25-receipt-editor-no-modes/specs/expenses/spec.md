# Spec Delta

## ADDED Requirements

### Requirement: Leftover amount of an itemized receipt
When the total exceeds the line items plus tax and tip, the editor SHALL show the difference as an "Everything else" line with its own split: everyone (the default on a new receipt), chosen people or groups, custom shares, or in proportion to what each person had. It SHALL start as the whole-receipt split in place when the first item was added, and as everyone when none was chosen, including on scanned receipts.

#### Scenario: Except the wine
- **WHEN** a $120.00 receipt lists Wine $40.00 for Nausher and Sam and Pasta $22.00 for Priya, on a tab with Nausher, Sam, Priya, and Jo
- **THEN** Everything else shows $58.00 for Everyone
- **AND** they consume 3450, 3450, 3650, and 1450 cents

#### Scenario: Earlier split carries over
- **WHEN** a receipt split between Alice and Bob gets a first item smaller than its total
- **THEN** Everything else is for Alice and Bob

#### Scenario: Leftover that doesn't divide evenly
- **WHEN** a new tab's $20.00 receipt lists a $10.00 line for Alice, leaving $10.00 for Alice, Bob, and Carol, listed in that order
- **THEN** Alice consumes 1334 cents and Bob and Carol 333 each

#### Scenario: Fixed amounts no longer fit
- **WHEN** a $100 split gives Alice a fixed $60 and a $50 item is added
- **THEN** the editor says Everything else's fixed amounts exceed $50 and blocks saving

#### Scenario: Older receipt with a leftover
- **WHEN** a receipt saved before this change, with a leftover, is opened and saved unchanged
- **THEN** Everything else reads "In proportion" and no balance changes

### Requirement: Items above the total
When line items plus tax and tip exceed the total, the editor SHALL say the difference is treated as a discount shared in proportion, SHALL show no Everything else line, and SHALL NOT block saving.

#### Scenario: Discount
- **WHEN** lines of $60.00 and $30.00 for Alice and Bob have a total of $81.00
- **THEN** the note shows $9.00 and they consume 5400 and 2700 cents

### Requirement: One split picker
The editor SHALL offer the same picker for the whole receipt, each line, and Everything else: Everyone, each person, each group, and equal, percent, or fixed-amount shares, plus units on a line with a quantity above 1 or with units already set. While Everyone has equal shares, choosing a person SHALL select only that person; removing the last choice SHALL return to Everyone. A split reads Everyone only when it is equal and covers exactly the people now on the tab.

#### Scenario: One person
- **WHEN** a line is for Everyone and the user taps Sam
- **THEN** the line is for Sam alone

#### Scenario: Fixed amount on a line
- **WHEN** a $40.00 line for Alice, Bob, and Carol gives Alice a fixed $10.00 and leaves the others equal
- **THEN** they consume 1000, 1500, and 1500 cents

#### Scenario: Unit line
- **WHEN** 2 of a line's 3 units are assigned
- **THEN** the editor says so and still saves

#### Scenario: Untouched split
- **WHEN** a split the user did not change is saved, including a stored line with nobody assigned
- **THEN** it is stored as it was

#### Scenario: Everyone and a later addition
- **WHEN** a receipt saved for Everyone is followed by a new person joining the tab
- **THEN** that receipt does not charge them

### Requirement: Item lines are collapsed
Each line SHALL show its name, amount, quantity above 1, and who it is for, with each person's name on their tab color, and SHALL open to edit. A newly added line SHALL start open.

#### Scenario: Scanned receipt
- **WHEN** a scanned draft with six items opens
- **THEN** six collapsed lines each read Everyone

### Requirement: Assign lines by person
With items, the editor SHALL offer tap to claim: choose a person, then tap lines to add or remove them. A line for Everyone becomes that person's alone; removing the last person returns it to Everyone. Lines with a group, units, or a custom split, and Everything else, SHALL NOT change this way. Each of those SHALL say why on hover, focus, or tap.

#### Scenario: Claiming
- **WHEN** the user chooses Sam and taps a line that is for Everyone
- **THEN** the line is for Sam, and each person's tile shows their new share

#### Scenario: Custom line
- **WHEN** a line is split 70 / 30 and tap to claim is on
- **THEN** tapping it changes nothing
- **AND** hovering, focusing, or tapping it says it has a custom split, to be changed by opening it

### Requirement: Share preview while editing
The editor SHALL show each person's share of the receipt and its total as it is edited, matching what saving would charge, beside the form on wide screens and above the save button on narrow ones. While the split can't be saved, it SHALL say why.

#### Scenario: Preview matches the save
- **WHEN** a user saves a receipt whose preview shows 334, 333, and 333 cents
- **THEN** the tab charges exactly those cents for it

### Requirement: Listed items on a whole-split receipt
A receipt that splits its total as a whole but has line items SHALL open with the whole split, showing the items as not used, and SHALL keep both unless the user chooses to split by item.

#### Scenario: Splitting by item
- **WHEN** the user chooses to split by item
- **THEN** each listed item becomes a line for Everyone and the whole split moves to Everything else
- **AND** until then the items can't be edited or added to

#### Scenario: Unrelated edit
- **WHEN** such a receipt's description is changed and saved
- **THEN** its items, split, and balances are unchanged

### Requirement: Receipts don't name a split mode
Receipt cards and balance breakdowns SHALL NOT label a receipt by split mode. A leftover split by its own shares SHALL appear as "Everything else" with its people.

#### Scenario: Breakdown
- **WHEN** Jo opens their breakdown for the wine receipt above
- **THEN** it lists Everything else at $14.50

### Requirement: Items that change nothing are marked
A line item that affects nobody's share SHALL stay visible with an info badge saying why, readable on hover, focus, or tap. This covers a line with no amount, in the editor, and the items of a whole-split receipt, in the editor and on the receipt card.

#### Scenario: Listed item on a whole split
- **WHEN** a receipt split as a whole lists "Tacos"
- **THEN** "Tacos" has a badge saying it doesn't affect who pays

#### Scenario: No amount
- **WHEN** a user adds a line and gives it no amount
- **THEN** it has a badge saying it needs an amount to count

## MODIFIED Requirements

### Requirement: Expense entry with line items

The system SHALL allow recording an expense with a payer, a total above zero, an optional description, tax, and tip, and line items, each with an amount. The payer and total SHALL be required. Line items SHALL be optional; one given an amount but no name SHALL be saved as "Item", and one with neither SHALL be dropped. A new expense SHALL start with no line items, split between everyone. Its payer SHALL start as the signed-in viewer's own participant on the tab when the viewer is one, and as no payer selected otherwise; the payer remains editable. Tax and tip SHALL be offered when the expense has line items or already has a tax or tip.

#### Scenario: Record itemized lunch

- **WHEN** a link holder records an expense with payer "A", line items ("Tacos" $24, "Guacamole" $8), tax $2.56, tip $6, total $40.56
- **THEN** the expense is stored with all line items and amounts and appears in the event's expense list

#### Scenario: Only a total

- **WHEN** a link holder records a $90.00 expense with a payer and no line items
- **THEN** the expense is saved and split between everyone

#### Scenario: Total missing or zero

- **WHEN** a link holder saves with the total blank or 0
- **THEN** nothing is saved and the editor asks for a valid total

### Requirement: Total filled from line items

While the expense editor's total is empty, it SHALL be filled with the line items plus tax and tip, and SHALL follow them as they change. Tax and tip SHALL count even before any line item has an amount, and the total SHALL stay empty while there is nothing to add up. The filled total SHALL remain editable. A total the user typed, or one the expense already had when the editor opened, SHALL NOT be changed. A total the user empties SHALL be filled again once they leave the field.

#### Scenario: Total follows the lines

- **WHEN** a link holder leaves the total empty, enters lines of $24 and $8, then a $2.56 tax
- **THEN** the total reads 32.00 after the lines and 34.56 after the tax

#### Scenario: Tax and tip without line amounts

- **WHEN** a link holder leaves the total empty, adds a blank line, and enters a $1 tax and a $2 tip
- **THEN** the total reads 3.00

#### Scenario: Typed total that matches the sum is kept

- **WHEN** the total was filled with 10.00, the link holder types 10.00 into it, and then adds a $20 line
- **THEN** the total still reads 10.00

#### Scenario: Emptied total is filled again

- **WHEN** a link holder empties the total of an expense with a $24 line and leaves the field
- **THEN** the total reads 24.00

### Requirement: Costs nobody is assigned

A cost with nobody assigned to it SHALL be split equally among everyone on the event at the time balances are computed, so the expense always adds up to its total. This covers a line item with no assignees, a whole-receipt split saved with nobody selected, and tax, tip, or any other difference on an itemized expense whose items charge nobody. The event page SHALL warn about line items with no assignees.

#### Scenario: Unassigned line item

- **WHEN** a stored itemized expense has a $10.00 line item with no assignees on an event with Alice, Bob, and Carol, listed in that order
- **THEN** Alice consumes 334 cents of it and Bob and Carol 333 each, and the event page warns that the item is split equally among everyone

#### Scenario: Assigning the item clears the warning

- **WHEN** a link holder edits that expense and assigns the item to Bob
- **THEN** Bob alone consumes 1000 cents and the warning is gone

### Requirement: Tax and tip allocation

For an expense with line items split by item, the system SHALL allocate tax and tip proportionally to each participant's pre-tax subtotal, including their share of Everything else, computed automatically without per-item tax entry. For an expense split as a whole, tax and tip are part of the total divided by the shares.

#### Scenario: Proportional allocation

- **WHEN** A consumed $60 pre-tax and B consumed $30 pre-tax on an itemized expense with $9 tax
- **THEN** A is allocated $6 of tax and B is allocated $3

#### Scenario: Tax follows Everything else

- **WHEN** a $66.00 expense has a $40.00 line for Alice, $6.00 tax, and Everything else for Bob
- **THEN** Alice consumes 4400 cents and Bob 2200

#### Scenario: Tax follows share weights in even mode

- **WHEN** a $100 expense including $9 tax with no line items is split 60% / 40%
- **THEN** the participants consume $60 and $40

### Requirement: Split modes by shares

The system SHALL split an expense with line items line by line (except a stored whole split with listed items), and one without as a whole among chosen participants or groups by their weighted shares. The user SHALL NOT be asked to choose between these. Both read participant sets and weights from `expense_shares` (see the `expense-weighted-shares` capability).

#### Scenario: Adding the first item

- **WHEN** a receipt split between Alice and Bob gets its first item
- **THEN** that split carries over to Everything else

#### Scenario: Removing the last item

- **WHEN** the only item is removed
- **THEN** the Everything else split becomes the whole receipt's split, and In proportion becomes Everyone

#### Scenario: Even mode ignores line items

- **WHEN** a stored whole-split expense with line items has 3 participants with equal shares and total $90
- **THEN** each participant's consumption is exactly $30

#### Scenario: Everyone equally replaces group mode

- **WHEN** a receipt without items is split equally between every participant
- **THEN** each consumes an equal share of the entire total

#### Scenario: Even mode uses shares for division

- **WHEN** an expense without items has 3 participants with shares (equal / equal / $40 fixed) on a $100 total
- **THEN** the $40 participant consumes $40 and the other two consume $30 each

#### Scenario: Itemized mode uses line-item shares

- **WHEN** an expense has multiple line items
- **THEN** each line item's cost is divided among the shares scoped to that line item

#### Scenario: Group mode removed

- **WHEN** an expense previously used `splitMode: "group"`
- **THEN** it is migrated to `splitMode: "even"` with equal shares for all event participants

### Requirement: Purchase date on the receipt card

The event page SHALL show a dated receipt's date, and its time when set, with the payer. The date and time SHALL appear exactly as entered for every viewer, whatever their time zone. An undated receipt SHALL show no date and no placeholder.

#### Scenario: Date and time shown

- **WHEN** anyone opens a tab with a receipt dated July 4, 2026 at 19:42
- **THEN** its card shows "Jul 4, 2026, 7:42 PM" after the payer

#### Scenario: Date alone shown

- **WHEN** a receipt has a date and no time
- **THEN** its card shows "Jul 4, 2026" and no time

#### Scenario: Viewer in another time zone

- **WHEN** viewers in Tokyo and Toronto open the same tab
- **THEN** both see the same date and time on the receipt

#### Scenario: Undated receipt

- **WHEN** a receipt has no date
- **THEN** its card shows only the payer

## REMOVED Requirements

### Requirement: Total reconciliation
**Reason**: A positive difference is now the Everything else line, and a negative one the discount note.
**Migration**: None; stored receipts keep their balances.
