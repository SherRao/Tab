# Spec Delta

## ADDED Requirements

### Requirement: User picks the tab's currency

The name step SHALL offer a currency picker listing the supported currencies, pre-selected with the creator's default currency. The created tab SHALL use the submitted currency. The server SHALL reject a currency outside the supported list and return the user to `/create` with an error, creating nothing.

#### Scenario: Default currency is pre-selected

- **WHEN** a user whose default currency is CAD opens `/create`
- **THEN** the currency picker shows "Canadian dollar (CAD)" selected

#### Scenario: Pick another currency

- **WHEN** the user picks "Japanese yen (JPY)", adds people, and creates the tab
- **THEN** the new tab's currency is JPY and its amounts are entered and shown in yen

#### Scenario: Choice survives going back

- **WHEN** the user picks EUR, continues to the people step, and chooses "Back"
- **THEN** the name step still shows EUR selected

#### Scenario: Forged currency

- **WHEN** a create request carries a currency code outside the supported list
- **THEN** no tab is created and the user is returned to `/create` with an error
