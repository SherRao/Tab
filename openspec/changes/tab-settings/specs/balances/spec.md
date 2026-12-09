# Spec Delta

## MODIFIED Requirements

### Requirement: Only the owner changes the simplified payments setting

The system SHALL let only the event owner turn simplified payments on or off, from the event's settings page. Any other request to change it SHALL leave the setting unchanged. Settle-up SHALL show the current mode to every viewer, including the owner, without a control to change it.

#### Scenario: Owner turns simplification off

- **WHEN** the event owner turns simplified payments off on the settings page and saves
- **THEN** the setting is saved and every viewer's settle-up shows the direct settlement

#### Scenario: Non-owner cannot change the setting

- **WHEN** a signed-in user who is not the owner tries to change the setting
- **THEN** the setting is unchanged and the event page shows an error saying only the owner can change it

#### Scenario: Signed-out viewer sees no control

- **WHEN** anyone, including the owner, views the event
- **THEN** the settle-up section shows the current mode without a control to change it
