# Spec Delta

## ADDED Requirements

### Requirement: User can describe the tab at creation

The `/create` form SHALL include an optional, empty description field. A description entered there SHALL be saved with the tab, and a blank one SHALL leave the tab without a description.

#### Scenario: Described at creation

- **WHEN** a user enters "Dinner for ten, split by course" and creates the tab
- **THEN** the new tab's page shows that description

#### Scenario: Left blank

- **WHEN** a user leaves the description empty and creates the tab
- **THEN** the tab is created with no description
