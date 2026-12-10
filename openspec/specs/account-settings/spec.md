# account-settings Specification

## Purpose
Gives a signed-in person one page to manage their own account: their name,
username, and picture, their sessions, and the place
where account settings planned next will appear.

## Requirements

### Requirement: Header menu opens the account page

For a signed-in viewer, the site header SHALL show their profile picture in place of the "My tabs" and "Sign out" links. Activating it SHALL open a menu with My tabs, Account, and Sign out. A signed-out viewer SHALL still see the Sign in link.

#### Scenario: Signed-in viewer opens the menu

- **WHEN** a signed-in user activates their picture in the header
- **THEN** a menu shows My tabs (to `/tabs`), Account (to `/account`), and Sign out

#### Scenario: Signed-out viewer

- **WHEN** a signed-out visitor views any page
- **THEN** the header shows the Sign in link and no picture menu

### Requirement: Only a signed-in user can open the account page

The account page SHALL show the signed-in user's own account. A signed-out visitor SHALL be sent to sign in and returned to the account page afterward.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens `/account`
- **THEN** they are sent to sign in, and after signing in they return to `/account`

#### Scenario: Signed-in user

- **WHEN** a signed-in user opens `/account`
- **THEN** the page shows their picture, display name, username, and email filled in

### Requirement: User edits their display name

The user SHALL be able to change their display name. It SHALL be required after trimming and at most 60 characters, the same rule as signup. Inside tabs, a participant linked to the account SHALL show the new display name.

#### Scenario: Valid display name

- **WHEN** a user saves the display name "Sam R."
- **THEN** their account shows "Sam R." and every tab where they are a linked participant shows "Sam R."

#### Scenario: Blank display name

- **WHEN** a user saves a display name that is empty after trimming
- **THEN** nothing is saved and the page shows an error that a name is required

### Requirement: User changes their username

The user SHALL be able to change their username. It SHALL be stored lowercased, SHALL match the signup rule (2 to 24 characters of lowercase letters, digits, and underscores), and SHALL NOT be taken by another account. Their old username SHALL become available to others.

#### Scenario: Available username

- **WHEN** a user changes their username from "sam" to "Sam_R"
- **THEN** their username becomes "sam_r" and account search finds them by "sam_r"

#### Scenario: Taken username

- **WHEN** a user picks a username another account already has
- **THEN** nothing is saved and the page shows that the username is taken

#### Scenario: Invalid username

- **WHEN** a user picks "a" or "sam r!"
- **THEN** nothing is saved and the page shows the username rule

#### Scenario: Unchanged username

- **WHEN** a user saves the form without changing their username
- **THEN** the save succeeds and the username is not reported as taken

### Requirement: User signs out of other sessions

The account page SHALL offer to sign out of every other session. Doing so SHALL end all of the user's sessions except the one making the request, which stays signed in.

#### Scenario: Two other devices

- **WHEN** a user signed in on three devices signs out other sessions from one of them
- **THEN** the other two devices are signed out on their next request and the current device stays signed in

### Requirement: Planned account settings are shown disabled

The account page SHALL show controls for uploading a picture, changing email, payment handles, default currency, email notifications, exporting data, and deleting the account. Each SHALL be disabled, SHALL be marked as coming later, and SHALL never be submitted or change anything.

#### Scenario: Planned controls

- **WHEN** a user opens the account page
- **THEN** each planned control is shown, disabled, and saving the page leaves the account's email and everything else outside the working settings unchanged

#### Scenario: Delete account is not available

- **WHEN** a user opens the account page
- **THEN** the delete-account control is disabled, and no request from the page can delete the account
