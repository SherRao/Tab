# Spec Delta

## MODIFIED Requirements

### Requirement: Being added to a tab notifies the account

When a signed-in user adds an existing account to a tab, either while creating the tab or later on its page, that account's owner SHALL get a notification saying who invited them and to which tab. Opening it SHALL go to the tab, where they can answer. Adding a person by email invitation or as a guest SHALL NOT create a notification.

#### Scenario: Added by username to an existing tab

- **GIVEN** Maya and Sam each have an account
- **WHEN** Maya adds Sam by username to "Tofino weekend"
- **THEN** Sam gets a notification that Maya invited them to "Tofino weekend"

#### Scenario: Added while the tab is created

- **WHEN** Maya creates "Thursday dinner club" with Sam picked from account search
- **THEN** Sam gets a notification that Maya invited them to "Thursday dinner club"
- **AND** Maya gets no notification for being added to the tab Maya created

#### Scenario: Invited by email

- **WHEN** Maya adds Priya to a tab by email invitation
- **THEN** no notification is created. Priya gets the invitation email
