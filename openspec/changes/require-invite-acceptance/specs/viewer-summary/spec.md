# Spec Delta

## MODIFIED Requirements

### Requirement: Non-participant viewer nudge

When a signed-in user views an event dashboard but is not yet a participant and has no pending invitation there, the system SHALL display a nudge indicating they are not in the tab. With a pending invitation, the invitation SHALL show instead.

#### Scenario: Signed-in non-participant
- **WHEN** a signed-in user views an event and is not a participant or invited
- **THEN** the dashboard displays "You're not in this tab yet"

#### Scenario: Invited viewer
- **WHEN** an invited, signed-in user views the event
- **THEN** the dashboard shows the invitation and not the nudge
