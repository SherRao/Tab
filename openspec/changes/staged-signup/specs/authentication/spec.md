# Spec Delta

## ADDED Requirements

### Requirement: Signup is shown in steps
The signup form SHALL show one step at a time: username and display name, then picture, then payment handle, with the current step number. The account SHALL be created only on submitting the last step.

#### Scenario: Moving forward
- **WHEN** a person fills in a username in the allowed format and a display name and chooses Next or presses Enter
- **THEN** the picture step shows, no account exists yet, and the sign-in link is still unused

#### Scenario: Required field missing
- **WHEN** the username or display name is empty or the username has a disallowed format, and the person chooses Next
- **THEN** they stay on the first step and the field is pointed out

#### Scenario: Going back
- **WHEN** a person goes back from a later step
- **THEN** every value they entered is still there

#### Scenario: Skipping the handle
- **WHEN** a person has typed part of a handle and chooses Skip
- **THEN** the account is created with no handle

#### Scenario: Without JavaScript
- **WHEN** the page is used with JavaScript off
- **THEN** the whole form and the Create account button show on one page, with no step controls, and submitting works

### Requirement: A rejected signup opens the step with the problem
After a rejection, the form SHALL show the step holding the rejected field, with the error message.

#### Scenario: Username taken
- **WHEN** the final submit is rejected because the username is taken
- **THEN** the first step shows with the error, and the picture and handle are kept

#### Scenario: Bad handle
- **WHEN** the final submit is rejected for the payment handle
- **THEN** the third step shows with the error and the handle as typed
