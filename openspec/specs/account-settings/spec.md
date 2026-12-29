# account-settings Specification

## Purpose
Gives a signed-in person one page to manage their own account: their name,
username, and picture, how they sign in, their default currency, their other
sessions, and the place where account settings planned next will appear.

## Requirements

### Requirement: Header menu opens the account page

For a signed-in viewer, the site header SHALL show their profile picture in place of the "My tabs" and "Sign out" links. Activating it SHALL open a menu that starts with their display name and @username, then My tabs, Account, and Sign out. A signed-out viewer SHALL see the Sign in link instead, except on the sign-in and signup pages themselves.

#### Scenario: Signed-in viewer opens the menu

- **WHEN** a signed-in user activates their picture in the header
- **THEN** a menu shows their display name and @username, then My tabs (to `/tabs`), Account (to `/account`), and Sign out

#### Scenario: Signed-out viewer

- **WHEN** a signed-out visitor views any page other than sign-in or signup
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

### Requirement: Default currency is saved on its own

The account page's preferences SHALL include a working default-currency picker showing the user's current default, saved with its own save control. Saving it SHALL change only the signed-in user's default currency, SHALL confirm the save on the account page, and SHALL never take a user id from the request.

#### Scenario: Save the default

- **WHEN** a user picks "Euro (EUR)" in preferences and saves
- **THEN** the account page confirms the save and shows EUR, and their display name, username, and picture are unchanged

#### Scenario: Signed-out request

- **WHEN** a request to save a default currency arrives with no session
- **THEN** nothing changes and the visitor is sent to sign in

### Requirement: Notifications card holds the notification settings

The account page SHALL show a notifications card, with the anchor `#notifications`, where the user chooses per category whether to be told in the app and by email. Its behavior is specified by the `notifications` capability ("Notification settings on the account page"). Its copy SHALL promise only the events that notify (being added to a tab, claim requests and answers, payments, and Tab updates), not receipts.

#### Scenario: Card is shown

- **WHEN** a user opens the account page
- **THEN** a notifications card lists the five categories, each with an "In the app" and a "By email" checkbox, and a Save button

#### Scenario: Tab updates row

- **WHEN** a user who never saved notification settings opens the account page
- **THEN** the Tab updates row has "In the app" checked and "By email" cleared, with a hint that it covers new features and improvements in Tab
