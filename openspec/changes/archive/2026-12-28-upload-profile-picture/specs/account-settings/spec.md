# Spec Delta

## MODIFIED Requirements

### Requirement: Planned account settings are shown disabled

The account page SHALL show controls for changing email and exporting data. Each SHALL be disabled, SHALL be marked as coming later, and SHALL never be submitted or change anything. Uploading a picture and deleting the account are not among them: they are provided by the `profile-pictures` and `account-deletion` capabilities.

#### Scenario: Planned controls

- **WHEN** a user opens the account page
- **THEN** each planned control is shown, disabled, and saving the page leaves the account's email and everything else outside the working settings unchanged

#### Scenario: Delete account is not available

- **WHEN** a user opens the account page
- **THEN** no planned control on the page deletes the account, and the delete control is the enabled one provided by the `account-deletion` capability

#### Scenario: Upload is no longer planned

- **WHEN** a user opens the picture picker
- **THEN** there is no disabled upload control marked as coming later

#### Scenario: Email notifications are no longer planned

- **WHEN** a user opens the account page
- **THEN** there is no disabled "Email notifications" control in the preferences card, and the working notification settings are in their own card
