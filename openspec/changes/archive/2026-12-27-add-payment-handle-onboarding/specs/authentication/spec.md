# Spec Delta

## ADDED Requirements

### Requirement: Signup offers an optional payment handle
The signup form SHALL offer one optional payment handle, for both emailed-link and Google signups, and SHALL say that people who owe the user money on a tab can see it. A filled handle SHALL follow the same per-service and card-number rules as the account page, and SHALL be saved together with the new account: both or neither.

#### Scenario: Handle entered
- **WHEN** a new person submits the form with Interac e-Transfer and `sam@example.com`
- **THEN** the account is created with that handle, and the account page lists it

#### Scenario: Left blank
- **WHEN** the handle and any service name are blank
- **THEN** the account is created with no handle, whichever service is selected

#### Scenario: Invalid handle
- **WHEN** the person submits `not an email` for Interac
- **THEN** no account is created, the page says what Interac takes, and the same sign-in link still works for a corrected submission

#### Scenario: Service name without a handle
- **WHEN** the person picks "Other", enters a service name, and leaves the handle blank
- **THEN** no account is created and the page asks for both

#### Scenario: Email already has an account
- **WHEN** the signup finds that its email already has an account
- **THEN** the person is signed in to it and its handles are unchanged

### Requirement: A rejected signup form keeps what was entered
When the signup form is rejected for any field, the page SHALL say why and SHALL show the username, display name, picture, payment service, service name, and handle as submitted. The entered values SHALL NOT appear in the page's address.

#### Scenario: Username taken
- **WHEN** a person fills in every field and the username belongs to another account
- **THEN** the page says so, and every field still holds what they entered

#### Scenario: Handle not in the address
- **WHEN** a signup is rejected for its handle
- **THEN** the address contains neither the handle nor the service name
