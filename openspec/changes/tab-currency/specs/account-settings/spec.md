# Spec Delta

## MODIFIED Requirements

### Requirement: Planned account settings are shown disabled

The account page SHALL show controls for uploading a picture, changing email, payment handles, email notifications, exporting data, and deleting the account. Each SHALL be disabled, SHALL be marked as coming later, and SHALL never be submitted or change anything.

#### Scenario: Planned controls

- **WHEN** a user opens the account page
- **THEN** each planned control is shown, disabled, and saving the page leaves the account's email and everything else outside the working settings unchanged

#### Scenario: Delete account is not available

- **WHEN** a user opens the account page
- **THEN** the delete-account control is disabled, and no request from the page can delete the account

## ADDED Requirements

### Requirement: Default currency is saved on its own

The account page's preferences SHALL include a working default-currency picker showing the user's current default, saved with its own save control. Saving it SHALL change only the signed-in user's default currency, SHALL confirm the save on the account page, and SHALL never take a user id from the request.

#### Scenario: Save the default

- **WHEN** a user picks "Euro (EUR)" in preferences and saves
- **THEN** the account page confirms the save and shows EUR, and their display name, username, and picture are unchanged

#### Scenario: Signed-out request

- **WHEN** a request to save a default currency arrives with no session
- **THEN** nothing changes and the visitor is sent to sign in
