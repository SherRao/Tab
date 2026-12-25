# Spec Delta

## MODIFIED Requirements

### Requirement: Graceful failure and fallback

The system SHALL show a clear message and route the user to manual entry when scanning fails, is refused by a limit, or produces no usable draft.

#### Scenario: Unreadable image

- **WHEN** reading yields no line items and no total
- **THEN** the system shows a message that the receipt could not be read and offers manual entry, preserving any partially recognized values in the editor

#### Scenario: Reconciliation still applies

- **WHEN** a scanned draft's items, tax, and tip differ from its total
- **THEN** the editor shows Everything else or the discount note, identical to manual entry

#### Scenario: Service unavailable

- **WHEN** the reading service is down, busy, or rejects the request
- **THEN** the scan screen shows a message without technical detail, and the user can try again or enter the expense manually

### Requirement: Scanned amounts use the tab currency

The system SHALL offer scanning on every tab and SHALL turn scanned amounts into integers in the minor unit of the tab's currency without floating-point arithmetic. It SHALL NOT convert between currencies. An amount with more decimals than the currency has SHALL be left out instead of rounded.

#### Scenario: Two-decimal tab

- **WHEN** a price of 12.34 is scanned on a CAD tab
- **THEN** the item is filled as 12.34 (stored as 1234)

#### Scenario: Zero-decimal tab

- **WHEN** a price of ¥1,200 is scanned on a JPY tab
- **THEN** the item is filled as 1200 (stored as 1200)

#### Scenario: Amount that doesn't fit the currency

- **WHEN** a total is read as 1.2 on a JPY tab
- **THEN** the total is left blank and is not filled as 1

#### Scenario: Unit price and quantity

- **WHEN** a line on a CAD tab has no line total, a unit price of 3.33, and a quantity of 3
- **THEN** the item's amount is exactly 999 cents

#### Scenario: Remainder is not hidden

- **WHEN** a CAD receipt reads as items of 333, 333, and 333 cents, no tax or tip, and a total of 1000 cents
- **THEN** the draft keeps 999 cents of items and a total of 1000 cents, and Everything else shows the 1 cent
