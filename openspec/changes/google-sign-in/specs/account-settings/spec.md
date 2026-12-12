# Spec Delta

## ADDED Requirements

### Requirement: Sign-in card shows the sign-in methods

The Sign-in card SHALL show that the account can always sign in with a link to its email. When Google sign-in is configured, it SHALL also show whether a Google account is connected and, if so, that Google account's email.

#### Scenario: Google connected

- **WHEN** a user whose account is connected to Google opens the account page
- **THEN** the Sign-in card shows the email link as always on and Google as connected, with the Google account's email

#### Scenario: Google not configured

- **WHEN** a user opens the account page on a deployment without Google sign-in configured
- **THEN** the Sign-in card shows the email link and no Google row

### Requirement: User connects Google

A user without a connected Google account SHALL be able to connect one from the account page. Any Google account not already connected to a different Tab account SHALL be accepted, whatever its email or verification status. The account's email SHALL NOT change.

#### Scenario: Connect

- **WHEN** a user connects a Google account that no Tab account uses
- **THEN** they return to the account page, which confirms Google is connected, and continuing with Google later signs in to this account

#### Scenario: Google account already used elsewhere

- **WHEN** a user tries to connect a Google account that is connected to a different Tab account
- **THEN** nothing changes and the account page says that Google account is already used by another account

#### Scenario: Another Google account is already connected

- **WHEN** a user whose account is connected to one Google account finishes connecting a different one
- **THEN** nothing changes and the account page says to disconnect the current Google account first

#### Scenario: Signed-in user changed on the way

- **WHEN** a user starts connecting Google and, before Google returns, the browser signs out or signs in to another Tab account
- **THEN** no account is connected and the person sees that connecting failed

#### Scenario: Cancelled at Google

- **WHEN** a user cancels on Google's consent screen while connecting
- **THEN** they return to the account page and nothing changes

### Requirement: User disconnects Google

A user with a connected Google account SHALL be able to disconnect it at any time. The account SHALL keep signing in by email link. Sessions SHALL NOT end.

#### Scenario: Disconnect

- **WHEN** a user disconnects Google
- **THEN** the account page confirms it, the current session stays signed in, and continuing with that Google account later is treated as a new Google sign-in
