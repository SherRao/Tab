# Spec Delta

## ADDED Requirements

### Requirement: Tab description

A tab SHALL have an optional description: plain text of at most 500 characters, with line breaks kept and no Markdown or links. Blank means no description. The event page SHALL show a non-blank description under the tab's title, to anyone who can open the tab. A tab with no description SHALL look the same as before the description existed.

#### Scenario: Described tab

- **WHEN** a link holder opens a tab whose description is "Four nights in Lisbon\nAirbnb only"
- **THEN** the description appears under the title with its line break, and any markup in it is shown as plain text

#### Scenario: No description

- **WHEN** a link holder opens a tab with no description
- **THEN** no description block appears
