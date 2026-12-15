# Spec Delta

## ADDED Requirements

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
