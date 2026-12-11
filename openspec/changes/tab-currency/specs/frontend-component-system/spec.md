# Spec Delta

## MODIFIED Requirements

### Requirement: Money formatting discipline

All money values, stored as integers in a currency's minor unit, SHALL be formatted for display through a single shared helper that takes the currency and produces its full-symbol output (e.g., `CA$17.74`, `$17.74` for USD, `¥1,774`, thousands-separated); converting minor units into editable decimal strings and parsing user-entered money strings SHALL each go through single shared helpers, also taking the currency, used by the expense editor, payment editor, and receipt flows. Percentages SHALL be parsed by their own helper, never by the money parser.

#### Scenario: Dashboard amounts

- **WHEN** balances, transfer amounts, grand total, or receipt line items render on the event dashboard
- **THEN** every amount is produced by the shared display formatter in the tab's currency

#### Scenario: Editor prefill

- **WHEN** the edit-expense form loads stored values into string inputs
- **THEN** values are produced by the shared minor-units-to-string helper with exactly the currency's number of decimals: 1234 reads "12.34" on a CAD tab and "1234" on a JPY tab

#### Scenario: Percent shares on a zero-decimal tab

- **WHEN** a user on a JPY tab enters a 12.5% total-level share
- **THEN** it is stored as 1250 basis points, the same as on a CAD tab

#### Scenario: Landing demo

- **WHEN** the landing page's ledger demo renders its sample amounts
- **THEN** they are formatted as US dollars through the same shared display formatter
