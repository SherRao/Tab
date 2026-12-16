# Spec Delta

## ADDED Requirements

### Requirement: Owner edits the tab description

The settings page SHALL include a description field, saved together with the name, date, currency, and simplified-payments setting. A description longer than 500 characters SHALL be refused, and the settings SHALL NOT change. A blank description SHALL clear it. Only the owner can change it.

#### Scenario: Owner sets a description

- **WHEN** the owner enters "Four nights in Lisbon" and saves
- **THEN** the event page shows that description, and reopening settings shows it in the field

#### Scenario: Too long

- **WHEN** the owner submits a description of 501 characters
- **THEN** the owner returns to the settings page with an error and the stored description is unchanged
