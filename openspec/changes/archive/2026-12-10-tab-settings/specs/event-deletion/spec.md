# Spec Delta

## MODIFIED Requirements

### Requirement: Creator can delete an event

The system SHALL allow the event owner to permanently delete an event via a confirmation action on the event's settings page. All associated data (participants, expenses, line items, share shares) are removed from the database.

#### Scenario: Owner deletes event from event page

- **WHEN** the event owner clicks the "Delete tab" button in the danger zone of their event's settings page
- **AND** confirms the deletion in the confirmation dialog
- **THEN** the event is permanently deleted from the database and all cascading dependent data (participants, expenses with line items and shares) are also removed
- **AND** the share link `/e/<token>` becomes invalid, showing "event deleted" state
- **AND** the user is redirected to their tabs list with a success toast

#### Scenario: Event page has no delete control

- **WHEN** anyone, including the owner, views the event page
- **THEN** no "Delete tab" control is shown there
