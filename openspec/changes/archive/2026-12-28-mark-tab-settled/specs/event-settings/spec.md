# Spec Delta

## MODIFIED Requirements

### Requirement: Planned settings appear disabled
The settings page SHALL show a control for regenerating the share link, in its group and styled like the working controls, but disabled. It SHALL show the event's current link, and saving SHALL never change anything through it.

#### Scenario: Disabled controls render
- **WHEN** the owner opens settings
- **THEN** the share link with a regenerate control is shown, and it can't be changed

#### Scenario: Forged values are ignored
- **WHEN** a settings save includes values for settled, share link, or owner
- **THEN** those values are ignored: the event's settled state, token, and owner are unchanged
