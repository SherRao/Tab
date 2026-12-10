# Spec Delta

## ADDED Requirements

### Requirement: Scanning is offered only for two-decimal currencies

The new-expense flow SHALL offer receipt scanning only when the tab's currency has two decimals. On any other tab it SHALL open straight to manual entry, with no scan control, so a scanned price is never stored at the wrong scale.

#### Scenario: Two-decimal tab

- **WHEN** a user opens the new-expense flow on a CAD tab
- **THEN** the scan step is offered, and a scanned price of 12.34 fills the item as 12.34 (stored as 1234)

#### Scenario: Zero-decimal tab

- **WHEN** a user opens the new-expense flow on a JPY tab
- **THEN** the manual editor opens directly and no "Scan receipt" control is shown
